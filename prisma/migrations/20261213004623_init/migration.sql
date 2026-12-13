-- CreateTable
CREATE TABLE "sales_staff" (
    "sales_staff_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employee_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "department" TEXT,
    "manager_id" INTEGER,
    "is_admin" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "sales_staff_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "sales_staff" ("sales_staff_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "customer" (
    "customer_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "customer_code" TEXT NOT NULL,
    "company_name" TEXT NOT NULL,
    "contact_name" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "daily_report" (
    "report_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sales_staff_id" INTEGER NOT NULL,
    "report_date" TEXT NOT NULL,
    "problem" TEXT,
    "plan" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "daily_report_sales_staff_id_fkey" FOREIGN KEY ("sales_staff_id") REFERENCES "sales_staff" ("sales_staff_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "visit_record" (
    "visit_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "report_id" INTEGER NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "visit_time" TEXT,
    "display_order" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "visit_record_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "daily_report" ("report_id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "visit_record_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer" ("customer_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "comment" (
    "comment_id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "report_id" INTEGER NOT NULL,
    "commenter_id" INTEGER NOT NULL,
    "target_type" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "comment_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "daily_report" ("report_id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "comment_commenter_id_fkey" FOREIGN KEY ("commenter_id") REFERENCES "sales_staff" ("sales_staff_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "session" (
    "token_hash" TEXT NOT NULL PRIMARY KEY,
    "sales_staff_id" INTEGER NOT NULL,
    "csrf_token" TEXT NOT NULL,
    "last_accessed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "session_sales_staff_id_fkey" FOREIGN KEY ("sales_staff_id") REFERENCES "sales_staff" ("sales_staff_id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "sales_staff_employee_code_key" ON "sales_staff"("employee_code");

-- CreateIndex
CREATE UNIQUE INDEX "sales_staff_email_key" ON "sales_staff"("email");

-- CreateIndex
CREATE INDEX "sales_staff_manager_id_idx" ON "sales_staff"("manager_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_customer_code_key" ON "customer"("customer_code");

-- CreateIndex
CREATE INDEX "daily_report_report_date_idx" ON "daily_report"("report_date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_report_sales_staff_id_report_date_key" ON "daily_report"("sales_staff_id", "report_date");

-- CreateIndex
CREATE INDEX "visit_record_report_id_idx" ON "visit_record"("report_id");

-- CreateIndex
CREATE INDEX "visit_record_customer_id_idx" ON "visit_record"("customer_id");

-- CreateIndex
CREATE INDEX "comment_report_id_idx" ON "comment"("report_id");

-- CreateIndex
CREATE INDEX "session_sales_staff_id_idx" ON "session"("sales_staff_id");
