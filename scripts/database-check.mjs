import { PGlite } from "@electric-sql/pglite";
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
  ) => {
    await role("service_role");
    try {
      return (
        await query(
          "select place_order($1::jsonb,$2::jsonb,$3,checkout_quote($2::jsonb,$3),$4,$5,$6,$7) as receipt",
          [
            JSON.stringify(buyer),
            JSON.stringify(items),
            method,
            tx,
            file,
            method === "cod" ? null : "Test Sender",
            method === "cod" ? null : "03001112222",
          ],
        )
      )[0].receipt;
    } finally {
      await role("anon");
    }
  };
  const proof = "12345678-1234-4000-8000-123456789012.jpg";
  await db.exec(`insert into auth.users values(gen_random_uuid());

update site_settings set delivery_fee=200,free_delivery_above=1000,jazzcash_number='test',jazzcash_title='test',jazzcash_enabled=true,bank_enabled=true, bank_title='Bank test',iban='PK00',bank_name='Test';`);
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
    "select * from admin_history",
    "select * from payment_attempts",
    "select iban from site_settings",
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
  await deny("select * from track_order('AA-000001','03000000000')");
  await deny(
    "insert into storage.objects values ('payment-screenshots','12345678-1234-4000-8000-123456789012.jpg',null)",
  );
  await db.exec("reset role");
  await query(
    "insert into storage.objects values('payment-screenshots',$1,$2)",
    [proof, { size: 1024, mimetype: "image/jpeg" }],
  );
  await role("anon");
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
  await assert.rejects(
    order([item], "jazzcash", "Test-123", "fake.png"),
    /screenshot/,
  );
  await assert.rejects(
    order([item], "jazzcash", null, proof),
    /transaction ID/,
  );
  assert.equal(await order(), "AA-000001");
  await order([{ ...item, qty: 3 }], "jazzcash", " Test-123 ", proof);
  await assert.rejects(
    order([item], "jazzcash", "test-123"),
    /transaction ID has already/,
  );
  await assert.rejects(
    order([item], "jazzcash", "other", proof),
    /screenshot has already/,
  );
  await role("service_role");
  assert.deepEqual(
    await query("select * from track_order('AA-000001','03000000000')"),
    [
      {
        order_status: "new",
        tracking_number: null,
        courier_status: null,
        payment_status: "cod_pending",
        payment_method: "cod",
        rejection_reason: null,
      },
    ],
  );
  assert.equal(
    (await query("select * from track_order('AA-000001','03000000001')"))
      .length,
    0,
  );
  await role("authenticated");
  await assert.rejects(
    query("select review_payment(gen_random_uuid(),now(),'approve')"),
    /Admin access/,
  );
  await assert.rejects(query("select payment_summary()"), /Admin access/);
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
      { total: 1000, payment_status: "cod_pending" },
      { total: 1200, payment_status: "under_verification" },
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
  // Payment flows run against actual PostgreSQL roles and constraints.
  await role("authenticated");
  const receiptByMethod = async (method) =>
    (
      await query(
        "select order_number from orders where payment_method=$1 order by created_at limit 1",
        [method],
      )
    )[0].order_number;
  const cash = await receiptByMethod("cod"),
    transfer = await receiptByMethod("jazzcash");
  const review = (number, decision, reason = null) =>
    query(
      "select review_payment(id,updated_at,$2,$3) from orders where order_number=$1",
      [number, decision, reason],
    );
  const payStatus = async (number) =>
    (
      await query("select payment_status from orders where order_number=$1", [
        number,
      ])
    )[0].payment_status;
  assert.equal(await payStatus(cash), "cod_pending");
  await deny("update orders set payment_status='paid'");
  await assert.rejects(review(cash, "approve"), /cannot be changed/);
  await review(cash, "collect");
  assert.equal(await payStatus(cash), "paid");
  await assert.rejects(review(cash, "collect"), /cannot be changed/);
  await review(cash, "refund");
  assert.equal(await payStatus(cash), "refunded");
  await assert.rejects(review(transfer, "reject", " "), /rejection reason/);
  await review(transfer, "reject", "Incorrect reference");
  assert.equal(await payStatus(transfer), "rejected");
  await role("service_role");
  const correction = (phone, tx) =>
    query("select correct_transfer($1,$2,$3)", [transfer, phone, tx]);
  const rejection = (
    await query("select * from track_order($1,'03000000000')", [transfer])
  )[0];
  assert.equal(rejection.rejection_reason, "Incorrect reference");
  assert(!("admin_note" in rejection));
  await assert.rejects(correction("03000000001", "Fixed-1"), /Check the order/);
  await assert.rejects(
    correction("03000000000", "test-123"),
    /already been used/,
  );
  await correction("03000000000", "Fixed-1");
  await assert.rejects(correction("03000000000", "Fixed-2"), /Check the order/);
  await role("authenticated");
  assert.equal(await payStatus(transfer), "under_verification");
  assert.equal(
    (
      await query(
        "select admin_id from admin_history where action='Customer correction'",
      )
    )[0].admin_id,
    null,
  );
  await review(transfer, "approve");
  assert.equal(await payStatus(transfer), "paid");
  assert.equal(
    (
      await query(
        "select count(*)::int as n from admin_history where admin_id=$1 and action='Payment review'",
        [owner],
      )
    )[0].n,
    4,
  );
  assert.deepEqual(
    (await query("select payment_summary() as metrics"))[0].metrics,
    { today: 5, pending: 0, paid: 1200, cod: 2400 },
  );
  await role("anon");
  await assert.rejects(
    order([item], "jazzcash", "test-123", null, {
      ...customer,
      phone: "03000000003",
    }),
    /already been used/,
  );
  const bank = await order([item], "bank", "test-123", null, {
    ...customer,
    phone: "03000000003",
  });
  await role("authenticated");
  assert.equal(await payStatus(bank), "under_verification");
  await query("update site_settings set bank_enabled=false");
  await role("anon");
  await assert.rejects(order([item], "bank", "bank-123"), /not available/);
  await role("service_role");
  await assert.rejects(
    query("select place_order($1,$2,'cod','{}')", [
      { ...customer, phone: "03000000004" },
      JSON.stringify([item]),
    ]),
    /changed/,
  );
  await assert.rejects(
    query("select place_order($1,$2,'jazzcash','{}','ABC')", [
      { ...customer, phone: "03000000004" },
      JSON.stringify([item]),
    ]),
    /sender/,
  );
  console.log(
    "COD collection, approval, refund, same-method duplicates, safe corrections, history, dashboard and method switches passed",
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
