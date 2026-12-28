-- CreateTable
CREATE TABLE "CaptureToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT,
    "prefix" TEXT,
    "emailAlias" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "unparsedCount" INTEGER NOT NULL DEFAULT 0,
    "apiWindowStart" TIMESTAMP(3),
    "apiCount" INTEGER NOT NULL DEFAULT 0,
    "emailWindowStart" TIMESTAMP(3),
    "emailCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CaptureToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingExpense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "merchant" TEXT NOT NULL,
    "merchantNorm" TEXT NOT NULL,
    "cardLast4" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "sources" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "suggestedCategoryId" TEXT,
    "fingerprint" TEXT NOT NULL,
    "transactionId" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForwardingVerification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForwardingVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CaptureToken_userId_key" ON "CaptureToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CaptureToken_tokenHash_key" ON "CaptureToken"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "CaptureToken_emailAlias_key" ON "CaptureToken"("emailAlias");

-- CreateIndex
CREATE UNIQUE INDEX "PendingExpense_transactionId_key" ON "PendingExpense"("transactionId");

-- CreateIndex
CREATE INDEX "PendingExpense_userId_status_idx" ON "PendingExpense"("userId", "status");

-- CreateIndex
CREATE INDEX "PendingExpense_userId_fingerprint_idx" ON "PendingExpense"("userId", "fingerprint");

-- CreateIndex
CREATE INDEX "ForwardingVerification_userId_createdAt_idx" ON "ForwardingVerification"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "CaptureToken" ADD CONSTRAINT "CaptureToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingExpense" ADD CONSTRAINT "PendingExpense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingExpense" ADD CONSTRAINT "PendingExpense_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForwardingVerification" ADD CONSTRAINT "ForwardingVerification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

