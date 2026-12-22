"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitKeepingValues } from "@/lib/client/form-submit";
import { updateOrder } from "@/lib/actions/admin/store";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, PAYMENT_STATUSES, PAYMENT_STATUS_LABEL } from "@/lib/commerce/status";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import type { ActionResult, Order } from "@/types";
import { FormMessage } from "./ui";

export function OrderStatusForm({ order }: { order: Order }) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(updateOrder, null);
  const [status, setStatus] = useState(order.status);
  // Cancelled and returned orders are closed: stock has been settled and they can't be reopened.
  const locked = order.status === "cancelled" || order.status === "returned";
  const closing = !locked && (status === "cancelled" || status === "returned");
  const statuses = ORDER_STATUSES.filter((s) => {
    if (s === order.status) return true;
    if (s === "returned") return order.status === "shipped" || order.status === "delivered";
    if (s === "cancelled") return order.status !== "delivered";
    return true;
  });
  const formRef = useRef<HTMLFormElement>(null);

  // The note belongs to the update just saved; don't add it to the history twice.
  useEffect(() => {
    const note = formRef.current?.elements.namedItem("note");
    if (state?.ok && note instanceof HTMLTextAreaElement) note.value = "";
  }, [state]);
  return (
    <form ref={formRef} action={formAction} onSubmit={submitKeepingValues(formAction)} className="space-y-4">
      <input type="hidden" name="order_id" value={order.id} />
      <FormMessage state={state} />
      <Field label="Order status" htmlFor="status">
        <Select id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value as Order["status"])} disabled={locked}>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      </Field>
      {locked && <input type="hidden" name="status" value={order.status} />}
      <Field label="Payment status" htmlFor="payment_status" hint={order.payment_method === "bank_transfer" ? "Mark as Paid only after confirming the transfer in your bank account." : "For COD, mark as Paid once the courier remits the cash."}>
        <Select id="payment_status" name="payment_status" defaultValue={order.payment_status}>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PAYMENT_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Courier" htmlFor="courier">
          <Input id="courier" name="courier" maxLength={80} defaultValue={order.courier ?? ""} placeholder="e.g. TCS, Leopards" />
        </Field>
        <Field label="Tracking number" htmlFor="tracking_number">
          <Input id="tracking_number" name="tracking_number" maxLength={80} defaultValue={order.tracking_number ?? ""} />
        </Field>
      </div>
      {closing && (
        <div className="space-y-3 rounded-xl bg-red-50 p-3 text-red-800">
          <Field label={status === "returned" ? "Return reason" : "Cancellation reason"} htmlFor="reason">
            <Input id="reason" name="reason" maxLength={500} placeholder="Private, for your records" />
          </Field>
          {status === "returned" && (
            <Checkbox name="restock" defaultChecked label="Items are resellable: put them back in stock" />
          )}
          <Checkbox
            name="confirm_cancel"
            label={status === "returned" ? "Confirm return. This closes the order and can't be undone." : "Confirm cancellation — items return to stock. This can't be undone."}
          />
        </div>
      )}
      <Field label="Note for history (optional)" htmlFor="note" hint="Shown in the order history">
        <Textarea id="note" name="note" rows={2} maxLength={500} />
      </Field>
      <Field label="Internal notes" htmlFor="admin_notes" hint="Private — never shown to the customer">
        <Textarea id="admin_notes" name="admin_notes" rows={3} defaultValue={order.admin_notes ?? ""} />
      </Field>
      <Button type="submit" loading={pending} className="w-full">
        Update order
      </Button>
    </form>
  );
}
