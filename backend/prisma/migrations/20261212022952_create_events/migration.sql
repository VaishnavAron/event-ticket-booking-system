-- CreateTable
CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "eventCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "ticketPrice" DECIMAL(18,2) NOT NULL,
    "availableSeats" INTEGER NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Event_eventCode_key" ON "Event"("eventCode");

-- Keep money and inventory nonnegative even when written outside the API.
ALTER TABLE "Event"
    ADD CONSTRAINT "Event_ticketPrice_nonnegative" CHECK ("ticketPrice" >= 0),
    ADD CONSTRAINT "Event_availableSeats_nonnegative" CHECK ("availableSeats" >= 0);
