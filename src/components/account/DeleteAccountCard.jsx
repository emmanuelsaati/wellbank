import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function DeleteAccountCard() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setDeleting(true);
    setError("");
    try {
      const res = await base44.functions.invoke("deleteAccount", {});
      if (res.data?.error) {
        setError(res.data.error);
        setDeleting(false);
        return;
      }
      await base44.auth.logout();
      navigate("/login");
    } catch (e) {
      setError(
        e?.response?.data?.error ||
          "The account could not be deleted. Contact Wellbank support and we will finish it for you."
      );
      setDeleting(false);
    }
  };

  const confirmed = confirmText.trim().toUpperCase() === "DELETE";

  return (
    <div className="wb-card p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
          <Trash2 className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[13px] font-bold text-secondary">Account settings</p>
          <p className="text-[10.5px] text-slate-500">Manage your Wellbank account</p>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-red-100 bg-red-50/40 p-3.5">
        <p className="text-[12px] font-bold text-red-700">Delete account permanently</p>
        <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-600">
          <li>· Your profile, member number and contact details are erased</li>
          <li>· Family members, care orders and notifications are removed</li>
          <li>· Your Wellbank account is closed and you are signed out</li>
          <li>· Financial receipts are kept only for audit and legal records</li>
        </ul>
        <Button
          className="mt-3 h-10 w-full bg-red-600 text-[12px] font-semibold hover:bg-red-700"
          onClick={() => {
            setConfirmText("");
            setError("");
            setOpen(true);
          }}
        >
          <Trash2 className="mr-1.5 h-4 w-4" /> Delete account permanently
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete your account permanently?</DialogTitle>
            <DialogDescription>
              This cannot be undone. Type DELETE below to confirm.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            autoCapitalize="characters"
            className="h-11"
          />
          {error && <p className="text-[12px] text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              Keep my account
            </Button>
            <Button
              className="flex-1 bg-red-600 hover:bg-red-700"
              disabled={deleting || !confirmed}
              onClick={remove}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}