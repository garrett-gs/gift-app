"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ItemForm } from "@/components/items/item-form";
import { KindPicker, type ItemKind } from "@/components/items/kind-picker";
import { RequestForm } from "@/components/items/request-form";
import { addItem } from "@/actions/items";
import { addRequest } from "@/actions/requests";
import { FAB_CLASSES } from "@/components/layout/add-item-fab";

export function AddItemDialog({
  registryId,
  floating = false,
  allowRequests = false,
}: {
  registryId: string;
  floating?: boolean;
  allowRequests?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ItemKind>("item");

  function show() {
    setKind("item");
    setOpen(true);
  }

  const boundAction = async (formData: FormData) => {
    return await addItem(registryId, formData);
  };

  return (
    <>
      {floating ? (
        <button
          type="button"
          aria-label="Add an item"
          className={FAB_CLASSES}
          onClick={show}
        >
          <Plus className="h-7 w-7" strokeWidth={2.5} />
        </button>
      ) : (
        <Button className="gap-2" onClick={show}>
          <Plus className="h-4 w-4" />
          Add Item
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{allowRequests ? "What are you adding?" : "Add an item"}</DialogTitle>
          </DialogHeader>
          {allowRequests && <KindPicker value={kind} onChange={setKind} />}
          {kind === "item" ? (
            <ItemForm
              action={boundAction}
              submitLabel="Add Item"
              onSuccess={() => setOpen(false)}
            />
          ) : (
            <RequestForm
              key={kind}
              kind={kind}
              save={(input) => addRequest(registryId, input)}
              submitLabel={kind === "idea" ? "Add Idea" : "Add Gift Card"}
              onSuccess={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
