BEGIN;
DO $$
BEGIN
  CREATE TYPE "EventStatus" AS ENUM ('SCHEDULED', 'CANCELLED', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "SaleMode" AS ENUM ('RESERVATION', 'PURCHASE');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('NOT_REQUIRED', 'TEST_PAID');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "TicketStatus" AS ENUM ('VALID', 'VOID');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "AnnouncementType" AS ENUM ('INFO', 'TIME_CHANGE', 'ENTRY', 'OTHER');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "SupportStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "SupportCategory" AS ENUM ('TICKET', 'ORDER', 'ACCOUNT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
CREATE TABLE IF NOT EXISTS "artists" (
  "id" SERIAL NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "genre" VARCHAR(80) NOT NULL,
  "country" VARCHAR(80) NOT NULL,
  "description" TEXT,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "venues" (
  "id" SERIAL NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "city" VARCHAR(100) NOT NULL,
  "address" VARCHAR(250) NOT NULL,
  "capacity" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "events" (
  "id" SERIAL NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "event_date" TIMESTAMPTZ(3) NOT NULL,
  "day_count" INTEGER DEFAULT 1 NOT NULL,
  "ends_at" TIMESTAMPTZ(3),
  "sales_start_at" TIMESTAMPTZ(3),
  "pass_price" DECIMAL(12,2),
  "price" DECIMAL(12,2) NOT NULL,
  "total_seats" INTEGER NOT NULL,
  "available_seats" INTEGER NOT NULL,
  "status" "EventStatus" DEFAULT 'SCHEDULED' NOT NULL,
  "sale_mode" "SaleMode" DEFAULT 'RESERVATION' NOT NULL,
  "age_rating" VARCHAR(16) DEFAULT 'NOT_SET' NOT NULL,
  "age_policy" VARCHAR(16) DEFAULT 'CONDITIONAL' NOT NULL,
  "short_description" TEXT,
  "full_description" TEXT,
  "event_program" TEXT,
  "poster_url" VARCHAR(250),
  "artist_id" INTEGER NOT NULL,
  "venue_id" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "cancellation_reason" VARCHAR(40),
  "cancellation_details" VARCHAR(500),
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "bookings" (
  "id" SERIAL NOT NULL,
  "customer_name" VARCHAR(120) NOT NULL,
  "customer_email" VARCHAR(254) NOT NULL,
  "quantity" INTEGER NOT NULL,
  "day_index" INTEGER DEFAULT 0 NOT NULL,
  "pass_group" VARCHAR(40),
  "pass_type" VARCHAR(12) DEFAULT 'DAY' NOT NULL,
  "total_price" DECIMAL(12,2) NOT NULL,
  "status" "BookingStatus" DEFAULT 'CONFIRMED' NOT NULL,
  "kind" "SaleMode" DEFAULT 'RESERVATION' NOT NULL,
  "payment_status" "PaymentStatus" DEFAULT 'NOT_REQUIRED' NOT NULL,
  "event_id" INTEGER NOT NULL,
  "user_id" INTEGER,
  "zone_code" VARCHAR(32) DEFAULT 'GENERAL' NOT NULL,
  "zone_name" VARCHAR(100) DEFAULT 'Входной билет' NOT NULL,
  "seat_label" VARCHAR(80),
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "promo_code_id" INTEGER,
  "discount_amount" DECIMAL(12,2) DEFAULT 0 NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "tickets" (
  "id" SERIAL NOT NULL,
  "booking_id" INTEGER NOT NULL,
  "serial" INTEGER NOT NULL,
  "code" VARCHAR(48) NOT NULL,
  "status" "TicketStatus" DEFAULT 'VALID' NOT NULL,
  "issued_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "used_at" TIMESTAMP(3),
  "owner_user_id" INTEGER,
  "owner_name" VARCHAR(120),
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "event_artists" (
  "event_id" INTEGER NOT NULL,
  "artist_id" INTEGER NOT NULL,
  PRIMARY KEY ("event_id", "artist_id")
);
CREATE TABLE IF NOT EXISTS "users" (
  "id" SERIAL NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "role" "UserRole" DEFAULT 'CUSTOMER' NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "user_sessions" (
  "id" SERIAL NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "user_id" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "seat_holds" (
  "id" SERIAL NOT NULL,
  "event_id" INTEGER NOT NULL,
  "day_index" INTEGER DEFAULT 0 NOT NULL,
  "zone_code" VARCHAR(32) NOT NULL,
  "seat_label" VARCHAR(80) NOT NULL,
  "token_hash" VARCHAR(64) NOT NULL,
  "user_id" INTEGER,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "promo_codes" (
  "id" SERIAL NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "percent" INTEGER DEFAULT 0 NOT NULL,
  "amount" DECIMAL(12,2) DEFAULT 0 NOT NULL,
  "active" BOOLEAN DEFAULT TRUE NOT NULL,
  "max_uses" INTEGER,
  "uses" INTEGER DEFAULT 0 NOT NULL,
  "expires_at" TIMESTAMP(3),
  "event_id" INTEGER,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "artist_follows" (
  "user_id" INTEGER NOT NULL,
  "artist_id" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("user_id", "artist_id")
);
CREATE TABLE IF NOT EXISTS "user_notifications" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "message" VARCHAR(500) NOT NULL,
  "event_id" INTEGER,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "ticket_transfers" (
  "id" SERIAL NOT NULL,
  "ticket_id" INTEGER NOT NULL,
  "from_user_id" INTEGER NOT NULL,
  "to_user_id" INTEGER NOT NULL,
  "transferred_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "ticket_refunds" (
  "id" SERIAL NOT NULL,
  "ticket_id" INTEGER NOT NULL,
  "requester_id" INTEGER NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "status" "RefundStatus" DEFAULT 'PENDING' NOT NULL,
  "seat_snapshot" VARCHAR(80),
  "reviewer_id" INTEGER,
  "decision_note" VARCHAR(500),
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "reviewed_at" TIMESTAMP(3),
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "event_announcements" (
  "id" SERIAL NOT NULL,
  "event_id" INTEGER NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "message" TEXT NOT NULL,
  "type" "AnnouncementType" DEFAULT 'INFO' NOT NULL,
  "emails_sent" INTEGER DEFAULT 0 NOT NULL,
  "emails_failed" INTEGER DEFAULT 0 NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "support_requests" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "subject" VARCHAR(120) NOT NULL,
  "category" "SupportCategory" DEFAULT 'OTHER' NOT NULL,
  "status" "SupportStatus" DEFAULT 'OPEN' NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "support_messages" (
  "id" SERIAL NOT NULL,
  "request_id" INTEGER NOT NULL,
  "sender_id" INTEGER,
  "is_bot" BOOLEAN DEFAULT FALSE NOT NULL,
  "body" VARCHAR(2000) NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "saved_cards" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "label" VARCHAR(50) NOT NULL,
  "brand" VARCHAR(25) NOT NULL,
  "bank" VARCHAR(50),
  "expiry_month" INTEGER,
  "expiry_year" INTEGER,
  "last_4" VARCHAR(4) NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "event_cancellation_refunds" (
  "id" SERIAL NOT NULL,
  "ticket_id" INTEGER NOT NULL,
  "booking_id" INTEGER NOT NULL,
  "event_id" INTEGER NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
  "reference" VARCHAR(150),
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "processed_at" TIMESTAMP(3),
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "event_mail_outbox" (
  "id" SERIAL NOT NULL,
  "event_id" INTEGER NOT NULL,
  "email" VARCHAR(254) NOT NULL,
  "type" VARCHAR(24) NOT NULL,
  "subject" VARCHAR(300) NOT NULL,
  "body_html" TEXT NOT NULL,
  "body_text" TEXT NOT NULL,
  "status" VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
  "attempts" INTEGER DEFAULT 0 NOT NULL,
  "sent_at" TIMESTAMP(3),
  "last_error" VARCHAR(500),
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "festival_slots" (
  "id" SERIAL NOT NULL,
  "event_id" INTEGER NOT NULL,
  "artist_id" INTEGER NOT NULL,
  "day_index" INTEGER NOT NULL,
  "stage" VARCHAR(80) NOT NULL,
  "starts_at" TIMESTAMPTZ(3) NOT NULL,
  "ends_at" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "event_favorites" (
  "user_id" INTEGER NOT NULL,
  "event_id" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("user_id", "event_id")
);
CREATE INDEX IF NOT EXISTS "artists_name_idx" ON "artists" ("name");
CREATE INDEX IF NOT EXISTS "venues_city_idx" ON "venues" ("city");
CREATE INDEX IF NOT EXISTS "events_artist_id_idx" ON "events" ("artist_id");
CREATE INDEX IF NOT EXISTS "events_venue_id_idx" ON "events" ("venue_id");
CREATE INDEX IF NOT EXISTS "events_event_date_idx" ON "events" ("event_date");
CREATE INDEX IF NOT EXISTS "events_status_idx" ON "events" ("status");
CREATE INDEX IF NOT EXISTS "bookings_event_id_idx" ON "bookings" ("event_id");
CREATE INDEX IF NOT EXISTS "bookings_pass_group_idx" ON "bookings" ("pass_group");
CREATE INDEX IF NOT EXISTS "bookings_customer_email_idx" ON "bookings" ("customer_email");
CREATE INDEX IF NOT EXISTS "bookings_user_id_idx" ON "bookings" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "bookings_event_id_day_index_zone_code_seat_label_key" ON "bookings" (
  "event_id",
  "day_index",
  "zone_code",
  "seat_label"
);
CREATE UNIQUE INDEX IF NOT EXISTS "tickets_code_key" ON "tickets" ("code");
CREATE UNIQUE INDEX IF NOT EXISTS "tickets_booking_id_serial_key" ON "tickets" ("booking_id", "serial");
CREATE INDEX IF NOT EXISTS "tickets_booking_id_idx" ON "tickets" ("booking_id");
CREATE INDEX IF NOT EXISTS "event_artists_artist_id_idx" ON "event_artists" ("artist_id");
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users" ("email");
CREATE UNIQUE INDEX IF NOT EXISTS "user_sessions_token_hash_key" ON "user_sessions" ("token_hash");
CREATE INDEX IF NOT EXISTS "user_sessions_user_id_idx" ON "user_sessions" ("user_id");
CREATE INDEX IF NOT EXISTS "user_sessions_expires_at_idx" ON "user_sessions" ("expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "seat_holds_event_id_day_index_zone_code_seat_label_key" ON "seat_holds" (
  "event_id",
  "day_index",
  "zone_code",
  "seat_label"
);
CREATE INDEX IF NOT EXISTS "seat_holds_expires_at_idx" ON "seat_holds" ("expires_at");
CREATE UNIQUE INDEX IF NOT EXISTS "promo_codes_code_key" ON "promo_codes" ("code");
CREATE INDEX IF NOT EXISTS "user_notifications_user_id_created_at_idx" ON "user_notifications" (
  "user_id",
  "created_at"
);
CREATE INDEX IF NOT EXISTS "ticket_transfers_ticket_id_idx" ON "ticket_transfers" ("ticket_id");
CREATE UNIQUE INDEX IF NOT EXISTS "ticket_refunds_ticket_id_key" ON "ticket_refunds" ("ticket_id");
CREATE INDEX IF NOT EXISTS "ticket_refunds_status_created_at_idx" ON "ticket_refunds" (
  "status",
  "created_at"
);
CREATE INDEX IF NOT EXISTS "event_announcements_event_id_created_at_idx" ON "event_announcements" (
  "event_id",
  "created_at"
);
CREATE INDEX IF NOT EXISTS "support_requests_user_id_updated_at_idx" ON "support_requests" (
  "user_id",
  "updated_at"
);
CREATE INDEX IF NOT EXISTS "support_requests_status_updated_at_idx" ON "support_requests" (
  "status",
  "updated_at"
);
CREATE INDEX IF NOT EXISTS "support_messages_request_id_created_at_idx" ON "support_messages" (
  "request_id",
  "created_at"
);
CREATE INDEX IF NOT EXISTS "saved_cards_user_id_idx" ON "saved_cards" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "event_cancellation_refunds_ticket_id_key" ON "event_cancellation_refunds" (
  "ticket_id"
);
CREATE INDEX IF NOT EXISTS "event_cancellation_refunds_event_id_status_idx" ON "event_cancellation_refunds" (
  "event_id",
  "status"
);
CREATE INDEX IF NOT EXISTS "event_mail_outbox_event_id_status_idx" ON "event_mail_outbox" (
  "event_id",
  "status"
);
CREATE UNIQUE INDEX IF NOT EXISTS "festival_slots_event_id_artist_id_starts_at_key" ON "festival_slots" (
  "event_id",
  "artist_id",
  "starts_at"
);
CREATE INDEX IF NOT EXISTS "festival_slots_event_id_day_index_starts_at_idx" ON "festival_slots" (
  "event_id",
  "day_index",
  "starts_at"
);
CREATE INDEX IF NOT EXISTS "event_favorites_event_id_idx" ON "event_favorites" ("event_id");
DO $$
BEGIN
  ALTER TABLE "events"
    ADD CONSTRAINT "events_artist_id_fkey"
    FOREIGN KEY ("artist_id")
    REFERENCES "artists" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "events"
    ADD CONSTRAINT "events_venue_id_fkey"
    FOREIGN KEY ("venue_id")
    REFERENCES "venues" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_promo_code_id_fkey"
    FOREIGN KEY ("promo_code_id")
    REFERENCES "promo_codes" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "tickets"
    ADD CONSTRAINT "tickets_owner_user_id_fkey"
    FOREIGN KEY ("owner_user_id")
    REFERENCES "users" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "tickets"
    ADD CONSTRAINT "tickets_booking_id_fkey"
    FOREIGN KEY ("booking_id")
    REFERENCES "bookings" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_artists"
    ADD CONSTRAINT "event_artists_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_artists"
    ADD CONSTRAINT "event_artists_artist_id_fkey"
    FOREIGN KEY ("artist_id")
    REFERENCES "artists" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "seat_holds"
    ADD CONSTRAINT "seat_holds_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "seat_holds"
    ADD CONSTRAINT "seat_holds_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "promo_codes"
    ADD CONSTRAINT "promo_codes_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "artist_follows"
    ADD CONSTRAINT "artist_follows_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "artist_follows"
    ADD CONSTRAINT "artist_follows_artist_id_fkey"
    FOREIGN KEY ("artist_id")
    REFERENCES "artists" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "user_notifications"
    ADD CONSTRAINT "user_notifications_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_transfers"
    ADD CONSTRAINT "ticket_transfers_ticket_id_fkey"
    FOREIGN KEY ("ticket_id")
    REFERENCES "tickets" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_transfers"
    ADD CONSTRAINT "ticket_transfers_from_user_id_fkey"
    FOREIGN KEY ("from_user_id")
    REFERENCES "users" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_transfers"
    ADD CONSTRAINT "ticket_transfers_to_user_id_fkey"
    FOREIGN KEY ("to_user_id")
    REFERENCES "users" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_refunds"
    ADD CONSTRAINT "ticket_refunds_ticket_id_fkey"
    FOREIGN KEY ("ticket_id")
    REFERENCES "tickets" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_refunds"
    ADD CONSTRAINT "ticket_refunds_requester_id_fkey"
    FOREIGN KEY ("requester_id")
    REFERENCES "users" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "ticket_refunds"
    ADD CONSTRAINT "ticket_refunds_reviewer_id_fkey"
    FOREIGN KEY ("reviewer_id")
    REFERENCES "users" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_announcements"
    ADD CONSTRAINT "event_announcements_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "support_requests"
    ADD CONSTRAINT "support_requests_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "support_messages"
    ADD CONSTRAINT "support_messages_request_id_fkey"
    FOREIGN KEY ("request_id")
    REFERENCES "support_requests" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "support_messages"
    ADD CONSTRAINT "support_messages_sender_id_fkey"
    FOREIGN KEY ("sender_id")
    REFERENCES "users" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "saved_cards"
    ADD CONSTRAINT "saved_cards_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_cancellation_refunds"
    ADD CONSTRAINT "event_cancellation_refunds_ticket_id_fkey"
    FOREIGN KEY ("ticket_id")
    REFERENCES "tickets" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_cancellation_refunds"
    ADD CONSTRAINT "event_cancellation_refunds_booking_id_fkey"
    FOREIGN KEY ("booking_id")
    REFERENCES "bookings" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_cancellation_refunds"
    ADD CONSTRAINT "event_cancellation_refunds_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_mail_outbox"
    ADD CONSTRAINT "event_mail_outbox_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "festival_slots"
    ADD CONSTRAINT "festival_slots_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "festival_slots"
    ADD CONSTRAINT "festival_slots_artist_id_fkey"
    FOREIGN KEY ("artist_id")
    REFERENCES "artists" ("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_favorites"
    ADD CONSTRAINT "event_favorites_user_id_fkey"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
DO $$
BEGIN
  ALTER TABLE "event_favorites"
    ADD CONSTRAINT "event_favorites_event_id_fkey"
    FOREIGN KEY ("event_id")
    REFERENCES "events" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$$;
COMMIT;
