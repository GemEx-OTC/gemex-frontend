"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  X,
  Building2,
  CheckCircle,
  AlertCircle,
  Loader2,
  Mail,
  Bell,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"
import {
  getSupportedBanks,
  validateBankAccount,
  type Bank,
  type UserDetails,
} from "@/lib/api/admin"
import { useUpdateUserBankAccount } from "@/lib/hooks/use-admin"
import { BankSelector } from "@/components/bank-selector"

interface UpdateBankAccountModalProps {
  isOpen: boolean
  onClose: () => void
  user: Pick<
    UserDetails,
    | "id"
    | "fullName"
    | "email"
    | "cacVerified"
    | "rcNumber"
    | "bankAccount"
    | "referralBankAccount"
  > | null
  initialAccountType?: "settlement" | "referral"
  onSuccess?: () => void
}

export function UpdateBankAccountModal({
  isOpen,
  onClose,
  user,
  initialAccountType = "settlement",
  onSuccess,
}: UpdateBankAccountModalProps) {
  const updateBankMutation = useUpdateUserBankAccount()

  const [accountType, setAccountType] = useState<"settlement" | "referral">(
    initialAccountType
  )
  const [banks, setBanks] = useState<Bank[]>([])
  const [loadingBanks, setLoadingBanks] = useState(false)

  const [bankCode, setBankCode] = useState("")
  const [bankName, setBankName] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [accountName, setAccountName] = useState("")
  const [reason, setReason] = useState("")

  const [verifying, setVerifying] = useState(false)
  const [verificationError, setVerificationError] = useState("")

  useEffect(() => {
    if (isOpen) {
      setAccountType(initialAccountType)
      setBankCode("")
      setBankName("")
      setAccountNumber("")
      setAccountName("")
      setReason("")
      setVerificationError("")
      loadBanks()
    }
  }, [isOpen, initialAccountType, user?.id])

  const loadBanks = async () => {
    try {
      setLoadingBanks(true)
      const data = await getSupportedBanks()
      const banksArray = Array.isArray(data) ? data : []
      if (banksArray.length > 0) {
        setBanks(banksArray)
        return
      }
      throw new Error("Empty banks list")
    } catch {
      try {
        const localBanks = await import("@/lib/data/banks.json")
        const fallbackArray = Array.isArray(localBanks.default)
          ? localBanks.default
          : Array.isArray(localBanks)
          ? (localBanks as unknown as Bank[])
          : []
        setBanks(fallbackArray)
      } catch {
        setBanks([])
      }
    } finally {
      setLoadingBanks(false)
    }
  }

  // Auto-resolve account holder name when 10 digits + bank code are selected
  useEffect(() => {
    if (!isOpen || accountNumber.length !== 10 || !bankCode) {
      return
    }

    let cancelled = false
    const verify = async () => {
      try {
        setVerifying(true)
        setVerificationError("")
        setAccountName("")
        const res = await validateBankAccount(accountNumber, bankCode)
        if (cancelled) return
        setAccountName(res.accountName)
        if (res.bankName && !bankName) {
          setBankName(res.bankName)
        }
      } catch (err: any) {
        if (cancelled) return
        setAccountName("")
        setVerificationError(
          err?.message || "Could not verify account number with selected bank"
        )
      } finally {
        if (!cancelled) {
          setVerifying(false)
        }
      }
    }

    verify()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountNumber, bankCode, isOpen])

  const handleRetryVerify = async () => {
    if (accountNumber.length !== 10 || !bankCode) return
    try {
      setVerifying(true)
      setVerificationError("")
      setAccountName("")
      const res = await validateBankAccount(accountNumber, bankCode)
      setAccountName(res.accountName)
      if (res.bankName && !bankName) {
        setBankName(res.bankName)
      }
    } catch (err: any) {
      setVerificationError(
        err?.message || "Could not verify account number with selected bank"
      )
    } finally {
      setVerifying(false)
    }
  }

  const currentAccount =
    accountType === "referral" ? user?.referralBankAccount : user?.bankAccount

  const accountTypeLabel =
    accountType === "referral"
      ? "Referral Payout Account"
      : "Settlement Account"

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!bankCode || !bankName || accountNumber.length !== 10 || !accountName) {
      toast.error("Please select a bank and verify a 10-digit account number")
      return
    }

    try {
      const res = await updateBankMutation.mutateAsync({
        id: user.id,
        data: {
          accountType,
          bankCode,
          bankName,
          accountNumber,
          accountName,
          reason: reason.trim() || undefined,
        },
      })
      toast.success(
        res.message ||
          "Account updated and user notified via email & in-app notification"
      )
      onSuccess?.()
      onClose()
    } catch (err: any) {
      toast.error(err?.message || "Failed to update bank account")
    }
  }

  return (
    <AnimatePresence>
      {isOpen && user && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[70] flex items-center justify-center p-4"
          onClick={() => !updateBankMutation.isPending && onClose()}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1E1E2B] border border-[#2D2D3D] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="p-5 border-b border-[#2D2D3D] flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#641AE4]/20 border border-[#641AE4]/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-[#A78BFA]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#F0F0F0] truncate">
                    Update {accountTypeLabel}
                  </h3>
                  <p className="text-xs text-[#808090] mt-0.5 truncate">
                    {user.fullName} ({user.email})
                    {user.cacVerified && user.rcNumber
                      ? ` • ${user.rcNumber}`
                      : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={updateBankMutation.isPending}
                className="p-1.5 text-[#808090] hover:text-[#F0F0F0] rounded-lg hover:bg-[#2D2D3D] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Account Type Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#2D2D3D]/50 border border-[#2D2D3D]">
                <button
                  type="button"
                  onClick={() => setAccountType("settlement")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                    accountType === "settlement"
                      ? "bg-[#C8F55A] text-[#1E1E2B]"
                      : "text-[#B0B0B8] hover:text-[#F0F0F0]"
                  }`}
                >
                  Settlement Account
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType("referral")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                    accountType === "referral"
                      ? "bg-[#C8F55A] text-[#1E1E2B]"
                      : "text-[#B0B0B8] hover:text-[#F0F0F0]"
                  }`}
                >
                  Referral Payout Account
                </button>
              </div>

              {/* Current Account */}
              {currentAccount?.accountNumber && (
                <div className="p-3.5 rounded-xl bg-[#2D2D3D]/40 border border-[#3D3D4D]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#808090] mb-1">
                    Current {accountTypeLabel}
                  </div>
                  <div className="text-sm font-semibold text-[#F0F0F0]">
                    {currentAccount.accountName}
                  </div>
                  <div className="text-xs text-[#808090] font-mono mt-0.5">
                    {currentAccount.bankName} • {currentAccount.accountNumber}
                  </div>
                </div>
              )}

              {/* Bank Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#F0F0F0]">
                  Select Bank
                </label>
                <BankSelector
                  value={bankCode}
                  onChange={(code, name) => {
                    setBankCode(code)
                    setBankName(name)
                    setAccountName("")
                    setVerificationError("")
                  }}
                  banks={banks}
                  isLoading={loadingBanks}
                  placeholder="Search Nigerian banks..."
                  disabled={updateBankMutation.isPending}
                />
              </div>

              {/* Account Number */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#F0F0F0]">
                    New Account Number (10 digits)
                  </label>
                  <span className="text-[11px] font-mono text-[#808090]">
                    {accountNumber.length}/10
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10)
                    setAccountNumber(cleaned)
                    if (cleaned.length !== 10) {
                      setAccountName("")
                      setVerificationError("")
                    }
                  }}
                  placeholder="0123456789"
                  disabled={updateBankMutation.isPending}
                  className="w-full px-4 py-3 rounded-xl bg-[#2D2D3D] border border-[#3D3D4D] focus:border-[#641AE4] text-[#F0F0F0] font-mono text-sm placeholder-[#808090] focus:outline-none transition-colors"
                />
              </div>

              {/* Verification Status */}
              {verifying && (
                <div className="p-3 rounded-xl bg-[#2D2D3D]/50 border border-[#3D3D4D] flex items-center gap-2.5 text-xs text-[#B0B0B8]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C8F55A] shrink-0" />
                  <span>Verifying account number with bank...</span>
                </div>
              )}

              {accountName && !verifying && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-400">
                      Verified Account Holder
                    </div>
                    <div className="text-sm font-bold text-[#F0F0F0] truncate">
                      {accountName}
                    </div>
                  </div>
                </div>
              )}

              {verificationError && !verifying && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs text-red-300">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{verificationError}</span>
                  </div>
                  {accountNumber.length === 10 && bankCode && (
                    <button
                      type="button"
                      onClick={handleRetryVerify}
                      className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold flex items-center gap-1 shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  )}
                </div>
              )}

              {/* Optional Reason */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#F0F0F0]">
                  Request Note / Support Ticket{" "}
                  <span className="text-[#808090] font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  placeholder="e.g. Updated per client support request #409"
                  disabled={updateBankMutation.isPending}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#2D2D3D] border border-[#3D3D4D] focus:border-[#641AE4] text-[#F0F0F0] text-xs placeholder-[#808090] focus:outline-none transition-colors"
                />
              </div>

              {/* Notification Info */}
              <div className="p-3 rounded-xl bg-[#641AE4]/10 border border-[#641AE4]/25 flex items-start gap-2.5 text-[11px] text-[#B0B0B8] leading-relaxed">
                <div className="flex items-center gap-1 text-[#A78BFA] mt-0.5 shrink-0">
                  <Mail className="w-3.5 h-3.5" />
                  <Bell className="w-3.5 h-3.5" />
                </div>
                <span>
                  Upon confirmation, the user will receive an{" "}
                  <strong className="text-[#F0F0F0]">email</strong> and{" "}
                  <strong className="text-[#F0F0F0]">in-app notification</strong>{" "}
                  confirming their {accountTypeLabel.toLowerCase()} was updated at
                  their request.
                </span>
              </div>

              {/* Footer */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={updateBankMutation.isPending}
                  className="px-4 py-2.5 rounded-xl border border-[#2D2D3D] hover:border-[#641AE4] text-[#F0F0F0] text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    updateBankMutation.isPending ||
                    verifying ||
                    !bankCode ||
                    accountNumber.length !== 10 ||
                    !accountName
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#C8F55A] hover:bg-[#B8E54A] disabled:opacity-50 disabled:cursor-not-allowed text-[#1E1E2B] text-xs font-bold flex items-center gap-2 transition-all"
                >
                  {updateBankMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Account</span>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
