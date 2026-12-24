import { PGlite } from "../.stage1-test/node_modules/@electric-sql/pglite/dist/index.js";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
try {
  await db.exec(`
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated;
grant all on storage.objects to anon,authenticated;
create publication supabase_realtime;
`);
  for (const file of readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
    console.log(file, "OK");
  }
  await db.exec(readFileSync("supabase/tests/verify.sql", "utf8"));
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  const role = (r) => db.exec("reset role;set role " + r);
  const deny = (sql) =>
    assert.rejects(query(sql), /permission denied|row-level security/);
  const customer = {
    name: "Test Buyer",
    phone: "+92 300 0000000",
    city: "Lahore",
    address: "Test Street 1",
  };
  const { id } = (
    await query(
      "insert into products(name,price,sale_price,slug,category_id,sizes,is_active) select 'Test',500,400,'test',id,array['M','L'],true from categories limit 1 returning id",
    )
  )[0];
  const item = { product_id: id, size: "M", qty: 2 };
  const order = async (
    items = [item],
    method = "cod",
    tx = null,
    file = null,
    buyer = customer,
  ) =>
    (
      await query(
        "select place_order($1::jsonb,$2::jsonb,$3,$4,$5) as receipt",
        [JSON.stringify(buyer), JSON.stringify(items), method, tx, file],
      )
    )[0].receipt;
  const proof = "12345678-1234-4000-8000-123456789012.jpg";
  await db.exec(`insert into auth.users values(gen_random_uuid());

update site_settings set delivery_fee=200,free_delivery_above=1000,jazzcash_number='test',jazzcash_title='test';`);
  const owner = (await query("select id from auth.users"))[0].id;
  await db.exec(
    readFileSync("supabase/setup/register-admin.sql", "utf8").replace(
      "REPLACE_WITH_OWNER_UID",
      owner,
    ),
  );
  await role("anon");
  for (const sql of [
    "select * from orders",
    "select * from order_items",
    "select * from inquiries",
    "select * from admin_users",
    "select pickup_address from site_settings",
    "insert into orders default values",
    "update products set price=1",
    "insert into storage.objects values ('product-images','test',null)",
    "insert into storage.objects values ('payment-screenshots','bad.exe',null)",
    "insert into inquiries(name,phone,message,status) values ('Test','03000000000','Test','replied')",
  ])
    await deny(sql);
  assert.equal((await query("select * from categories")).length, 10);
  assert.equal((await query("select * from products")).length, 1);
  await query(
    "insert into storage.objects values('payment-screenshots',$1,$2)",
    [proof, { size: 1024, mimetype: "image/jpeg" }],
  );
  assert.equal((await query("select * from storage.objects")).length, 0);
  for (const bad of [
    [],
    [item, item],
    [{ ...item, qty: 0 }],
    [{ ...item, qty: 1.5 }],
    [{ ...item, size: "XS" }],
    [{ ...item, price: 1 }],
    [item, { ...item, size: "L", qty: -1 }],
  ])
    await assert.rejects(order(bad), /Cart|Combine|Check product|unavailable/);
  await assert.rejects(
    order([item], "cod", null, null, { ...customer, phone: "abcd" }),
    /mobile/,
  );
  await assert.rejects(order([item], "jazzcash", "Test-123"), /screenshot/);
  await assert.rejects(
    order([item], "jazzcash", null, proof),
    /transaction ID/,
  );
  assert.equal(await order(), "AA-000001");
  await order([{ ...item, qty: 3 }], "jazzcash", " Test-123 ", proof);
  await assert.rejects(
    order([item], "jazzcash", "test-123", proof),
    /transaction ID has already/,
  );
  await assert.rejects(
    order([item], "jazzcash", "other", proof),
    /screenshot has already/,
  );
  assert.deepEqual(
    await query("select * from track_order('AA-000001','03000000000')"),
    [{ order_status: "new", tracking_number: null, courier_status: null }],
  );
  assert.equal(
    (await query("select * from track_order('AA-000001','03000000001')"))
      .length,
    0,
  );
  await role("authenticated");
  assert.equal((await query("select * from orders")).length, 0);
  await deny("insert into admin_users values(gen_random_uuid())");
  await db.exec(
    "reset role;select set_config('request.jwt.claim.sub',(select user_id::text from admin_users),false);set role authenticated",
  );
  assert.equal((await query("select * from storage.objects")).length, 1);
  assert.deepEqual(
    await query(
      "select total::int,payment_status from orders order by order_number",
    ),
    [
      { total: 1000, payment_status: "cod" },
      { total: 1200, payment_status: "awaiting_verification" },
    ],
  );
  await query("update products set is_active=false, sale_price=300");
  await role("anon");
  assert.equal((await query("select * from products")).length, 0);
  await assert.rejects(order(), /unavailable/);
  await role("authenticated");
  await query("update products set is_active=true,in_stock=false");
  await role("anon");
  await assert.rejects(order(), /unavailable/);
  await role("authenticated");
  await query("update products set in_stock=true");
  assert.deepEqual(
    await query("select distinct unit_price::int from order_items"),
    [{ unit_price: 400 }],
  );
  await role("anon");
  for (let i = 0; i < 3; i++) await order();
  await assert.rejects(
    order([item], "cod", null, null, { ...customer, phone: "03000000000" }),
    /Too many/,
  );
  const black = "36C · Black",
    pink = "36C · Pink";
  const setStock = (counts) =>
    query("update products set sizes=$1,variant_stock=$2 where id=$3", [
      [black, pink],
      counts === null ? null : JSON.stringify(counts),
      id,
    ]);
  const inventory = async () =>
    (
      await query(
        "select variant_stock, in_stock,stock_version from products where id=$1",
        [id],
      )
    )[0];
  const buy = (...items) =>
    order(items, "cod", null, null, { ...customer, phone: "03120000000" });
  const one = { ...item, size: black, qty: 1 };
  const two = { ...item, size: pink, qty: 2 };
  const initial = { [black]: 1, [pink]: 2 };
  const status = (receipt, value) =>
    query("update orders set order_status=$1 where order_number=$2", [
      value,
      receipt,
    ]);
  await role("authenticated");
  assert.equal(
    (await query("select low_stock_threshold from products"))[0]
      .low_stock_threshold,
    3,
  );
  await assert.rejects(
    query("update products set low_stock_threshold=-1"),
    /check constraint/,
  );
  await query("update products set low_stock_threshold=0");
  await query("update products set low_stock_threshold=5");
  for (const bad of [
    { [pink]: 2 },
    { ...initial, L: 1 },
    { ...initial, [pink]: -1 },
    { ...initial, [black]: 1.5 },
    { ...initial, [black]: "2" },
    { ...initial, [black]: null },
  ]) {
    await assert.rejects(setStock(bad), /stock/);
  }
  await setStock(initial);
  await status("AA-000001", "cancelled");
  const before = await inventory();
  assert.deepEqual(before.variant_stock, initial);
  await role("anon");
  await deny("update products set variant_stock=null");
  await deny("update products set low_stock_threshold=0");
  await assert.rejects(buy(one, { ...two, qty: 3 }), /stock/);
  assert.deepEqual(await inventory(), before, "failed cart rolled back");
  const receipt = await buy(one);
  assert.deepEqual((await inventory()).variant_stock, {
    ...initial,
    [black]: 0,
  });
  assert.equal((await inventory()).in_stock, true);
  await assert.rejects(buy(one), /stock/);
  await role("authenticated");
  assert.deepEqual(
    await query(
      "update products set variant_stock=$1 where stock_version=$2 returning id",
      [JSON.stringify(initial), before.stock_version],
    ),
    [],
  );
  await status(receipt, "cancelled");
  await status(receipt, "cancelled");
  assert.deepEqual((await inventory()).variant_stock, initial);
  await status(receipt, "confirmed");
  await role("anon");
  const second = await buy(two);
  assert.equal((await inventory()).in_stock, false);
  await assert.rejects(buy(two), /unavailable/);
  await role("authenticated");
  await status(second, "cancelled");
  assert.equal((await inventory()).in_stock, true);
  await role("anon");
  const replacement = await buy(two);
  await role("authenticated");
  await assert.rejects(status(second, "confirmed"), /stock/);
  await setStock(null);
  await setStock(initial);
  await status(replacement, "cancelled");
  assert.deepEqual((await inventory()).variant_stock, initial);
  await role("anon");
  await buy(two, one);
  assert.equal((await inventory()).in_stock, false);
  assert.equal(
    (await query("select low_stock_threshold from products"))[0]
      .low_stock_threshold,
    5,
  );
  console.log("Low stock defaults, limits, persistence and permissions passed");
  console.log(
    "Variant stock, rollback, stale edits, cancellation and reopening passed",
  );
  console.log("Database checks passed");
} catch (e) {
  console.error(e.message, e.detail, e.where, e.position, e.internalQuery);
  process.exitCode = 1;
} finally {
  await db.close();
}
