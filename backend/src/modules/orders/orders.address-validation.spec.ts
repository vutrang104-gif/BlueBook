import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException } from "@nestjs/common";
import { AddressesService } from "../addresses/addresses.service";
import { OrdersService } from "./orders.service";

const user = { id: 7, email: "address@test.local", name: "Address Test", avatarUrl: null, role: "customer" as const, status: "active" as const };
const baseDto = { idempotencyKey: "6a83a97d-9863-48cd-aa9a-499795e48bd3", paymentMethod: "payos" as const, note: "", items: [{ bookId: 1, quantity: 1 }] };

test("checkout without shipping details is rejected before order, payment, or payOS", async () => {
  const calls: string[] = [];
  const client = {
    query: async (sql: string) => {
      calls.push(sql);
      if (sql.startsWith("SELECT id,idempotency_hash")) return { rows: [] };
      return { rows: [] };
    },
    release: () => undefined,
  };
  const payments = { createInitial: async () => { throw new Error("payment must not be reached"); } };
  const service = new OrdersService(
    { connect: async () => client } as any,
    { findForCheckout: async () => { throw new Error("address lookup must not be reached"); } } as any,
    {} as any, {} as any, {} as any, payments as any, {} as any,
  );

  await assert.rejects(() => service.create(user, baseDto as any), (error: BadRequestException) => {
    assert.equal(error.getStatus(), 400);
    assert.deepEqual(error.getResponse(), { code: "SHIPPING_ADDRESS_REQUIRED", message: "Vui lòng chọn hoặc thêm địa chỉ giao hàng." });
    return true;
  });
  assert.equal(calls.some(sql => sql.startsWith("INSERT INTO orders")), false);
  assert.equal(calls.some(sql => sql.startsWith("INSERT INTO payments")), false);
});

test("checkout address lookup distinguishes nonexistent, foreign, and valid owned addresses", async () => {
  const rows = new Map<number, Record<string, unknown>>([
    [12, { id: 12, user_id: 99, recipient_name: "Other User", phone: "0900000000", address_line: "12 Other Street", ward: "", district: "", province: "", note: "", is_default: false }],
    [13, { id: 13, user_id: user.id, recipient_name: "Owned User", phone: "0900000001", address_line: "13 BlueBook Street", ward: "Ward", district: "", province: "City", note: "", is_default: true }],
  ]);
  const addresses = new AddressesService({ query: async (_sql: string, params: number[]) => ({ rows: rows.has(params[0]) ? [rows.get(params[0])] : [] }) } as any);

  await assert.rejects(() => addresses.findForCheckout(user.id, 11), (error: BadRequestException) => (error.getResponse() as any).code === "SHIPPING_ADDRESS_INVALID");
  await assert.rejects(() => addresses.findForCheckout(user.id, 12), (error: BadRequestException) => (error.getResponse() as any).code === "SHIPPING_ADDRESS_NOT_OWNED");
  const owned = await addresses.findForCheckout(user.id, 13);
  assert.equal(owned.id, 13);
  assert.equal(owned.recipientName, "Owned User");
});
