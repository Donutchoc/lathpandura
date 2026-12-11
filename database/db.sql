
-- =========================================================
-- WAREHOUSE AND DISTRIBUTION MANAGEMENT SYSTEM
-- PostgreSQL Database Schema
-- =========================================================

-- =========================================================
-- 1. USER MANAGEMENT
-- =========================================================

CREATE TABLE app_user (
    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_role (
    role_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE user_role (
    user_role_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES app_user(user_id),
    role_id BIGINT NOT NULL REFERENCES app_role(role_id),
    UNIQUE (user_id, role_id)
);

-- Optional initial roles
INSERT INTO app_role (role_name) VALUES
('ADMIN'),
('WAREHOUSE_MANAGER'),
('WAREHOUSE_DATA_ENTRY_OPERATOR'),
('ROUTE_MANAGER'),
('SALES_REP'),
('CUSTOMER_ORDER_MANAGER'),
('FLEET_MANAGER'),
('FLEET_DATA_ENTRY_OPERATOR'),
('CASHIER'),
('FINANCE_MANAGER');

-- =========================================================
-- 2. WAREHOUSE MANAGEMENT
-- =========================================================

CREATE TABLE warehouse (
    warehouse_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_name VARCHAR(150) NOT NULL,
    address TEXT,
    created_by BIGINT REFERENCES app_user(user_id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE warehouse_staff (
    warehouse_staff_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    user_id BIGINT NOT NULL REFERENCES app_user(user_id),
    assigned_from DATE NOT NULL,
    assigned_to DATE,
    CHECK (assigned_to IS NULL OR assigned_to >= assigned_from)
);

-- Only one active data-entry operator assignment per warehouse.
CREATE UNIQUE INDEX uq_warehouse_active_operator
ON warehouse_staff(warehouse_id)
WHERE assigned_to IS NULL;

-- A user cannot be actively assigned to multiple warehouses.
CREATE UNIQUE INDEX uq_user_active_warehouse
ON warehouse_staff(user_id)
WHERE assigned_to IS NULL;

-- =========================================================
-- 3. PRODUCT MANAGEMENT
-- =========================================================

CREATE TABLE product_category (
    category_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE brand (
    brand_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    brand_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE product (
    product_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES product_category(category_id),
    brand_id BIGINT NOT NULL REFERENCES brand(brand_id),
    product_name VARCHAR(150) NOT NULL,
    description TEXT,
    unit VARCHAR(30) NOT NULL,
    selling_price NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (selling_price >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE warehouse_category (
    warehouse_category_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    category_id BIGINT NOT NULL REFERENCES product_category(category_id),
    UNIQUE (warehouse_id, category_id)
);

CREATE TABLE inventory (
    inventory_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    quantity_on_hand NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (quantity_on_hand >= 0),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (warehouse_id, product_id)
);

-- =========================================================
-- 4. SUPPLIER AND PURCHASING
-- =========================================================

CREATE TABLE supplier (
    supplier_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_name VARCHAR(150) NOT NULL,
    contact_number VARCHAR(20),
    email VARCHAR(150),
    address TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE purchase_invoice (
    purchase_invoice_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id BIGINT NOT NULL REFERENCES supplier(supplier_id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    invoice_number VARCHAR(100) NOT NULL,
    invoice_date DATE NOT NULL,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (total_amount >= 0),
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED')),
    UNIQUE (supplier_id, invoice_number)
);

CREATE TABLE purchase_invoice_item (
    purchase_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_invoice_id BIGINT NOT NULL
        REFERENCES purchase_invoice(purchase_invoice_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE goods_receipt (
    goods_receipt_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_invoice_id BIGINT NOT NULL
        REFERENCES purchase_invoice(purchase_invoice_id),
    received_by BIGINT NOT NULL REFERENCES app_user(user_id),
    received_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED'
        CHECK (status IN ('PENDING', 'RECEIVED', 'REJECTED'))
);

CREATE TABLE goods_receipt_item (
    receipt_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    goods_receipt_id BIGINT NOT NULL
        REFERENCES goods_receipt(goods_receipt_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    invoiced_quantity NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (invoiced_quantity >= 0),
    received_quantity NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (received_quantity >= 0),
    damaged_quantity NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (damaged_quantity >= 0),
    CHECK (damaged_quantity <= received_quantity)
);

CREATE TABLE supplier_payment (
    supplier_payment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id BIGINT NOT NULL REFERENCES supplier(supplier_id),
    recorded_by BIGINT REFERENCES app_user(user_id),
    payment_date DATE NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(30) NOT NULL,
    reference_number VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'CANCELLED'))
);

CREATE TABLE supplier_ledger (
    supplier_ledger_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id BIGINT NOT NULL REFERENCES supplier(supplier_id),
    purchase_invoice_id BIGINT REFERENCES purchase_invoice(purchase_invoice_id),
    supplier_payment_id BIGINT REFERENCES supplier_payment(supplier_payment_id),
    transaction_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    transaction_type VARCHAR(30) NOT NULL
        CHECK (transaction_type IN ('PURCHASE', 'PAYMENT', 'ADJUSTMENT')),
    debit NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
    credit NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
    description TEXT,
    CHECK (
        (purchase_invoice_id IS NOT NULL)::INTEGER +
        (supplier_payment_id IS NOT NULL)::INTEGER <= 1
    )
);

-- =========================================================
-- 5. ROUTES AND AREAS
-- =========================================================

CREATE TABLE route (
    route_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_name VARCHAR(100) NOT NULL UNIQUE,
    created_by BIGINT REFERENCES app_user(user_id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE area (
    area_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id BIGINT NOT NULL REFERENCES route(route_id),
    area_name VARCHAR(100) NOT NULL,
    UNIQUE (route_id, area_name)
);

CREATE TABLE route_assignment (
    route_assignment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id BIGINT NOT NULL REFERENCES route(route_id),
    sales_rep_id BIGINT NOT NULL REFERENCES app_user(user_id),
    assigned_from DATE NOT NULL,
    assigned_to DATE,
    CHECK (assigned_to IS NULL OR assigned_to >= assigned_from)
);

-- One active route per sales representative.
CREATE UNIQUE INDEX uq_sales_rep_active_route
ON route_assignment(sales_rep_id)
WHERE assigned_to IS NULL;

-- One active sales representative per route.
CREATE UNIQUE INDEX uq_route_active_sales_rep
ON route_assignment(route_id)
WHERE assigned_to IS NULL;

-- =========================================================
-- 6. CUSTOMER MANAGEMENT
-- =========================================================

CREATE TABLE customer (
    customer_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    area_id BIGINT NOT NULL REFERENCES area(area_id),
    customer_name VARCHAR(150) NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(150),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

-- =========================================================
-- 7. CUSTOMER ORDERS
-- =========================================================

CREATE TABLE customer_order (
    order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES customer(customer_id),
    recorded_by BIGINT REFERENCES app_user(user_id),
    order_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'INVOICED', 'CANCELLED')),
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (total_amount >= 0)
);

CREATE TABLE order_item (
    order_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES customer_order(order_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0)
);

-- =========================================================
-- 8. SALES INVOICES
-- =========================================================

CREATE TABLE sales_invoice (
    invoice_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT UNIQUE REFERENCES customer_order(order_id),
    customer_id BIGINT NOT NULL REFERENCES customer(customer_id),
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (total_amount >= 0),
    status VARCHAR(25) NOT NULL DEFAULT 'UNPAID'
        CHECK (status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'))
);

CREATE TABLE sales_invoice_item (
    invoice_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES sales_invoice(invoice_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0)
);

-- =========================================================
-- 9. DELIVERY MANIFEST
-- =========================================================

CREATE TABLE vehicle (
    vehicle_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    registration_number VARCHAR(30) NOT NULL UNIQUE,
    vehicle_type VARCHAR(60),
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
        CHECK (status IN ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'INACTIVE'))
);

CREATE TABLE delivery_manifest (
    manifest_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id BIGINT NOT NULL REFERENCES route(route_id),
    sales_rep_id BIGINT NOT NULL REFERENCES app_user(user_id),
    vehicle_id BIGINT NOT NULL REFERENCES vehicle(vehicle_id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    created_by BIGINT REFERENCES app_user(user_id),
    manifest_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PACKING', 'COMPLETED', 'LOADED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'))
);

CREATE TABLE manifest_invoice (
    manifest_invoice_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    manifest_id BIGINT NOT NULL REFERENCES delivery_manifest(manifest_id),
    invoice_id BIGINT NOT NULL UNIQUE REFERENCES sales_invoice(invoice_id),
    UNIQUE (manifest_id, invoice_id)
);

CREATE TABLE delivery_status (
    delivery_status_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    manifest_id BIGINT NOT NULL REFERENCES delivery_manifest(manifest_id),
    updated_by BIGINT NOT NULL REFERENCES app_user(user_id),
    status VARCHAR(25) NOT NULL,
    remarks TEXT,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE delivery_confirmation (
    confirmation_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES sales_invoice(invoice_id),
    confirmed_by BIGINT REFERENCES app_user(user_id),
    confirmation_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    delivery_status VARCHAR(25) NOT NULL
        CHECK (delivery_status IN ('DELIVERED', 'PARTIAL', 'FAILED', 'RETURNED')),
    delivered_quantity NUMERIC(14,3) NOT NULL DEFAULT 0
        CHECK (delivered_quantity >= 0),
    remarks TEXT
);

-- =========================================================
-- 10. INVENTORY TRANSACTIONS
-- =========================================================

CREATE TABLE stock_transaction (
    stock_transaction_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_id BIGINT NOT NULL REFERENCES warehouse(warehouse_id),
    product_id BIGINT NOT NULL REFERENCES product(product_id),
    goods_receipt_id BIGINT REFERENCES goods_receipt(goods_receipt_id),
    manifest_id BIGINT REFERENCES delivery_manifest(manifest_id),
    recorded_by BIGINT REFERENCES app_user(user_id),
    transaction_type VARCHAR(30) NOT NULL
        CHECK (transaction_type IN ('PURCHASE_RECEIVED', 'DISPATCHED', 'CUSTOMER_RETURN', 'ADJUSTMENT')),
    quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    transaction_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,
    CHECK (
        (goods_receipt_id IS NOT NULL)::INTEGER +
        (manifest_id IS NOT NULL)::INTEGER <= 1
    )
);

-- =========================================================
-- 11. CUSTOMER PAYMENTS AND COLLECTIONS
-- =========================================================

CREATE TABLE payment (
    payment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES customer(customer_id),
    sales_rep_id BIGINT NOT NULL REFERENCES app_user(user_id),
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    payment_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payment_method VARCHAR(20) NOT NULL
        CHECK (payment_method IN ('CASH', 'CHEQUE')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED'))
);

CREATE TABLE payment_allocation (
    allocation_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id BIGINT NOT NULL REFERENCES payment(payment_id),
    invoice_id BIGINT NOT NULL REFERENCES sales_invoice(invoice_id),
    allocated_amount NUMERIC(14,2) NOT NULL CHECK (allocated_amount > 0),
    UNIQUE (payment_id, invoice_id)
);

CREATE TABLE promissory_note (
    promissory_note_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    invoice_id BIGINT NOT NULL UNIQUE REFERENCES sales_invoice(invoice_id),
    note_number VARCHAR(100) NOT NULL UNIQUE,
    issue_date DATE NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'SETTLED', 'CANCELLED'))
);

CREATE TABLE cheque (
    cheque_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id BIGINT NOT NULL UNIQUE REFERENCES payment(payment_id),
    cheque_number VARCHAR(100) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    cheque_date DATE NOT NULL,
    image_path TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED'
        CHECK (status IN ('RECEIVED', 'DEPOSITED', 'CLEARED', 'BOUNCED', 'CANCELLED'))
);

CREATE TABLE cashier_handover (
    handover_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sales_rep_id BIGINT NOT NULL REFERENCES app_user(user_id),
    cashier_id BIGINT NOT NULL REFERENCES app_user(user_id),
    handover_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);

CREATE TABLE handover_payment (
    handover_payment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    handover_id BIGINT NOT NULL REFERENCES cashier_handover(handover_id),
    payment_id BIGINT NOT NULL UNIQUE REFERENCES payment(payment_id),
    UNIQUE (handover_id, payment_id)
);

CREATE TABLE bank_deposit (
    deposit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cashier_id BIGINT NOT NULL REFERENCES app_user(user_id),
    deposit_date DATE NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    deposit_reference VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED'))
);

CREATE TABLE deposit_cheque (
    deposit_cheque_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deposit_id BIGINT NOT NULL REFERENCES bank_deposit(deposit_id),
    cheque_id BIGINT NOT NULL UNIQUE REFERENCES cheque(cheque_id),
    UNIQUE (deposit_id, cheque_id)
);

-- =========================================================
-- 12. ACCOUNTING
-- =========================================================

CREATE TABLE account (
    account_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_code VARCHAR(30) NOT NULL UNIQUE,
    account_name VARCHAR(120) NOT NULL,
    account_type VARCHAR(20) NOT NULL
        CHECK (account_type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE journal_entry (
    journal_entry_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    created_by BIGINT REFERENCES app_user(user_id),
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'POSTED', 'CANCELLED')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE journal_line (
    journal_line_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    journal_entry_id BIGINT NOT NULL
        REFERENCES journal_entry(journal_entry_id),
    account_id BIGINT NOT NULL REFERENCES account(account_id),
    debit NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
    credit NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
    CHECK (
        (debit > 0 AND credit = 0) OR
        (credit > 0 AND debit = 0)
    )
);

-- =========================================================
-- 13. FLEET MANAGEMENT
-- =========================================================

CREATE TABLE driver (
    driver_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    driver_name VARCHAR(150) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE driver_licence (
    licence_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    driver_id BIGINT NOT NULL REFERENCES driver(driver_id),
    licence_number VARCHAR(100) NOT NULL UNIQUE,
    issue_date DATE,
    expiry_date DATE NOT NULL,
    CHECK (issue_date IS NULL OR expiry_date >= issue_date)
);

CREATE TABLE vehicle_assignment (
    assignment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id BIGINT NOT NULL REFERENCES vehicle(vehicle_id),
    driver_id BIGINT NOT NULL REFERENCES driver(driver_id),
    assigned_from DATE NOT NULL,
    assigned_to DATE,
    CHECK (assigned_to IS NULL OR assigned_to >= assigned_from)
);

CREATE TABLE vehicle_trip (
    trip_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    manifest_id BIGINT NOT NULL UNIQUE REFERENCES delivery_manifest(manifest_id),
    vehicle_id BIGINT NOT NULL REFERENCES vehicle(vehicle_id),
    driver_id BIGINT NOT NULL REFERENCES driver(driver_id),
    start_odometer NUMERIC(12,2) NOT NULL CHECK (start_odometer >= 0),
    end_odometer NUMERIC(12,2),
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    CHECK (end_odometer IS NULL OR end_odometer >= start_odometer),
    CHECK (end_time IS NULL OR end_time >= start_time)
);

CREATE TABLE fuel_record (
    fuel_record_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trip_id BIGINT NOT NULL REFERENCES vehicle_trip(trip_id),
    recorded_by BIGINT REFERENCES app_user(user_id),
    odometer_reading NUMERIC(12,2) NOT NULL CHECK (odometer_reading >= 0),
    fuel_litres NUMERIC(10,3) NOT NULL CHECK (fuel_litres > 0),
    fuel_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fuel_cost >= 0),
    fuel_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tyre (
    tyre_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id BIGINT NOT NULL REFERENCES vehicle(vehicle_id),
    serial_number VARCHAR(100) NOT NULL UNIQUE,
    fitted_date DATE NOT NULL,
    fitted_odometer NUMERIC(12,2) NOT NULL CHECK (fitted_odometer >= 0),
    expected_life_km NUMERIC(12,2) NOT NULL CHECK (expected_life_km > 0),
    removed_date DATE,
    removed_odometer NUMERIC(12,2),
    CHECK (removed_odometer IS NULL OR removed_odometer >= fitted_odometer)
);

-- =========================================================
-- END OF DATABASE SCHEMA
-- =========================================================
