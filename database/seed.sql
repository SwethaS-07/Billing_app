-- Arunijone Admin Panel — demo seed data (run after schema.sql)
USE `arunijone_admin`;

SET FOREIGN_KEY_CHECKS = 0;
DELETE FROM `inventory_transactions`;
DELETE FROM `inventory`;
DELETE FROM `product_images`;
DELETE FROM `products`;
DELETE FROM `store_locations`;
DELETE FROM `suppliers`;
DELETE FROM `categories`;
DELETE FROM `admins`;
SET FOREIGN_KEY_CHECKS = 1;

-- Admin login: admin@arunijone.in / Admin@123  (bcrypt hash, cost 10)
INSERT INTO `admins` (`id`, `name`, `email`, `password_hash`, `role`, `is_active`) VALUES
(1, 'Arunijone Owner', 'admin@arunijone.in', '$2b$10$OCqv0xI7TMvifgjty3sms.Pt8SS6pk.UQZocHc1tiZEDnOZ5pMt0K', 'super_admin', 1);

-- Category tree
INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `parent_id`, `sort_order`) VALUES
(1, 'Groceries', 'groceries', 'Everyday grocery essentials', NULL, 1),
(2, 'Rice & Grains', 'rice-and-grains', 'Rice, atta and grains', 1, 1),
(3, 'Cooking Oil', 'cooking-oil', 'Edible oils and ghee', 1, 2),
(4, 'Pulses', 'pulses', 'Dals and pulses', 1, 3),
(5, 'Spices', 'spices', 'Masalas and whole spices', 1, 4),
(6, 'Dairy & Eggs', 'dairy-and-eggs', 'Milk, curd, cheese and eggs', NULL, 2),
(7, 'Milk', 'milk', 'Fresh and packaged milk', 6, 1),
(8, 'Butter', 'butter', 'Butter and spreads', 6, 2),
(9, 'Cheese', 'cheese', 'Cheese varieties', 6, 3),
(10, 'Eggs', 'eggs', 'Farm fresh eggs', 6, 4),
(11, 'Household Essentials', 'household-essentials', 'Home and cleaning supplies', NULL, 3),
(12, 'Cleaning Products', 'cleaning-products', 'Cleaners and detergents', 11, 1),
(13, 'Detergents', 'detergents', 'Laundry detergents', 11, 2),
(14, 'Home Care', 'home-care', 'Home care products', 11, 3),
(15, 'Personal Care', 'personal-care', 'Beauty and hygiene', NULL, 4),
(16, 'Soaps', 'soaps', 'Bath and hand soaps', 15, 1),
(17, 'Hair Care', 'hair-care', 'Shampoo and conditioners', 15, 2),
(18, 'Skin Care', 'skin-care', 'Lotions and creams', 15, 3),
(19, 'Electronics', 'electronics', 'Electronics and accessories', NULL, 5),
(20, 'Accessories', 'accessories', 'Cables, chargers and more', 19, 1),
(21, 'Audio Products', 'audio-products', 'Headphones and speakers', 19, 2);

INSERT INTO `suppliers` (`id`, `supplier_name`, `contact_name`, `email`, `phone`) VALUES
(1, 'Fresh Valley Suppliers', 'Ramesh Kumar', 'contact@freshvalley.example', '9876500001'),
(2, 'Daily Dairy Co.', 'Sita Devi', 'sales@dailydairy.example', '9876500002'),
(3, 'Metro Home Goods', 'Arun Sharma', 'orders@metrohome.example', '9876500003');

INSERT INTO `store_locations` (`id`, `name`, `code`, `description`) VALUES
(1, 'Main Store — Aisle 1', 'MAIN-1', 'Grocery aisle'),
(2, 'Main Store — Aisle 2', 'MAIN-2', 'Dairy aisle'),
(3, 'Back Storage', 'STORAGE', 'Bulk storage');

-- Products: pricing, channels and inventory strategy are all persisted in MySQL
INSERT INTO `products`
(`id`, `product_name`, `slug`, `description`, `sku`, `barcode`, `category_id`, `subcategory_id`, `brand`, `weight`, `unit`,
 `selling_price`, `mrp`, `purchase_cost`, `gst_percentage`, `gst_included`, `stock_type`,
 `supplier_id`, `supplier_sku`, `supplier_cost`, `delivery_lead_time`, `supplier_managed_stock`,
 `show_on_website`, `show_in_flutter_pos`, `is_featured`, `status`, `created_by`, `updated_by`) VALUES
(1, 'Basmati Rice 5kg', 'basmati-rice-5kg', 'Premium long grain basmati rice, 5 kg bag', 'AR-GR-001', '8901234560012', 2, 1, 'India Gate', 5.000, 'kg', 649.00, 750.00, 520.00, 5.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 1, 'active', 1, 1),
(2, 'Sunflower Cooking Oil 1L', 'sunflower-cooking-oil-1l', 'Refined sunflower oil, 1 litre pouch', 'AR-GR-002', '8901234560029', 3, 1, 'Fortune', 1.000, 'litre', 149.00, 180.00, 112.00, 5.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 1, 'active', 1, 1),
(3, 'Toor Dal 1kg', 'toor-dal-1kg', 'Split pigeon peas, 1 kg pack', 'AR-GR-003', '8901234560036', 4, 1, 'Tata Sampann', 1.000, 'kg', 189.00, 220.00, 145.00, 5.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'active', 1, 1),
(4, 'Garam Masala 100g', 'garam-masala-100g', 'Blended Indian spices, 100 g', 'AR-GR-004', '8901234560043', 5, 1, 'Everest', 0.100, 'g', 78.00, 95.00, 52.00, 5.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'active', 1, 1),
(5, 'Fresh Milk 1L', 'fresh-milk-1l', 'Farm fresh toned milk, 1 litre', 'AR-DA-001', '8901234560050', 7, 6, 'Amul', 1.000, 'litre', 68.00, 70.00, 56.00, 0.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 1, 'active', 1, 1),
(6, 'Butter 500g', 'butter-500g', 'Salted butter, 500 g block', 'AR-DA-002', '8901234560067', 8, 6, 'Amul', 0.500, 'g', 285.00, 310.00, 240.00, 5.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'active', 1, 1),
(7, 'Cheddar Cheese 200g', 'cheddar-cheese-200g', 'Cheddar cheese block, 200 g', 'AR-DA-003', '8901234560074', 9, 6, 'Britannia', 0.200, 'g', 175.00, 210.00, 135.00, 12.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 0, 0, 'active', 1, 1),
(8, 'Farm Eggs — Pack of 12', 'farm-eggs-pack-of-12', 'Fresh brown eggs, pack of 12', 'AR-DA-004', '8901234560081', 10, 6, 'Fresh Valley', 12.000, 'pack', 99.00, 120.00, 78.00, 0.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'active', 1, 1),
(9, 'Liquid Detergent 2L', 'liquid-detergent-2l', 'Front load liquid detergent, 2 litre', 'AR-HE-001', '8901234560098', 13, 11, 'Surf Excel', 2.000, 'litre', 399.00, 499.00, 300.00, 18.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'active', 1, 1),
(10, 'Dishwash Gel 500ml', 'dishwash-gel-500ml', 'Dishwashing liquid gel, 500 ml', 'AR-HE-002', '8901234560104', 12, 11, 'Vim', 0.500, 'ml', 129.00, 160.00, 90.00, 18.00, 1, 'physical', NULL, NULL, NULL, NULL, 0, 1, 1, 0, 'inactive', 1, 1),
(11, 'USB-C Charging Cable 1m', 'usb-c-charging-cable-1m', 'Braided USB-C cable, 1 metre — supplier fulfilled', 'AR-EL-001', '8901234560111', 20, 19, 'CableWorks', 1.000, 'piece', 249.00, 399.00, 160.00, 18.00, 1, 'dropshipping', 3, 'CW-C1-BLK', 165.00, 4, 1, 1, 0, 0, 'active', 1, 1),
(12, 'Bluetooth Speaker Mini', 'bluetooth-speaker-mini', 'Portable Bluetooth speaker — supplier fulfilled', 'AR-EL-002', '8901234560128', 21, 19, 'SoundCore', 1.000, 'piece', 1499.00, 2499.00, 1100.00, 18.00, 1, 'dropshipping', 3, 'SC-MINI-02', 1120.00, 6, 1, 1, 0, 1, 'active', 1, 1);

INSERT INTO `inventory` (`id`, `product_id`, `available_stock`, `reorder_level`, `store_location_id`) VALUES
(1, 1, 120, 20, 1),
(2, 2, 84, 25, 1),
(3, 3, 18, 30, 1),   -- low stock
(4, 4, 65, 15, 1),
(5, 5, 40, 20, 2),
(6, 6, 8, 12, 2),    -- low stock
(7, 7, 0, 10, 2),    -- out of stock
(8, 8, 36, 12, 2),
(9, 9, 55, 15, 3),
(10, 10, 0, 10, 3),  -- out of stock
(11, 11, 0, 0, NULL),-- dropshipping: physical stock not tracked/deducted
(12, 12, 0, 0, NULL);

INSERT INTO `inventory_transactions`
(`inventory_id`, `product_id`, `previous_stock`, `updated_stock`, `quantity_changed`, `adjustment_type`, `reason`, `updated_by`, `created_at`) VALUES
(1, 1, 100, 120, 20, 'increase', 'Opening stock received', 1, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 3, 45, 18, -27, 'decrease', 'Stock sold in store', 1, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(6, 6, 20, 8, -12, 'decrease', 'Stock sold in store', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(7, 7, 10, 0, -10, 'decrease', 'Stock sold in store', 1, DATE_SUB(NOW(), INTERVAL 1 DAY));
