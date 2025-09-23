-- Sample data for testing the Installment Manager database schema
-- This file provides example data that can be used for testing and development

-- Insert sample businesses
INSERT INTO businesses (name, logo_url, contact_info) VALUES 
('شرکت تجاری سپهر', 'https://example.com/sepehr-logo.png', '{"phone": "+98912345678", "address": "تهران، خیابان ولیعصر، پلاک 123", "email": "info@sepehr.com"}'),
('فروشگاه الکترونیک آریا', NULL, '{"phone": "+98935678901", "address": "اصفهان، خیابان چهارباغ، پلاک 456", "website": "https://aria-shop.com"}'),
('مجموعه تجاری پارس', 'https://example.com/pars-logo.png', '{"phone": "+98913456789", "address": "شیراز، بلوار زند، پلاک 789", "email": "contact@pars.ir", "fax": "+98713456789"}');

-- Get business IDs for reference (you'll need to replace these UUIDs with actual ones after insertion)
-- To get actual UUIDs, run: SELECT id, name FROM businesses;

-- Sample users (replace business_id values with actual UUIDs)
-- INSERT INTO users (business_id, full_name, email, hashed_password, role) VALUES 
-- ('your-business-uuid-1', 'احمد رضایی', 'ahmad@sepehr.com', '$2b$12$hashedpassword1', 'admin'),
-- ('your-business-uuid-1', 'فاطمه احمدی', 'fateme@sepehr.com', '$2b$12$hashedpassword2', 'staff'),
-- ('your-business-uuid-2', 'علی محمدی', 'ali@aria.com', '$2b$12$hashedpassword3', 'admin'),
-- ('your-business-uuid-3', 'مریم حسینی', 'maryam@pars.ir', '$2b$12$hashedpassword4', 'admin');

-- Sample customers (replace business_id values with actual UUIDs)
-- INSERT INTO customers (business_id, full_name, phone_number, national_id) VALUES 
-- ('your-business-uuid-1', 'محمد علی زاده', '+98912111111', '1234567890'),
-- ('your-business-uuid-1', 'زهرا کریمی', '+98935222222', '0987654321'),
-- ('your-business-uuid-1', 'حسن محمودی', '+98913333333', '1357924680'),
-- ('your-business-uuid-2', 'سارا احمدی', '+98912444444', '2468135790'),
-- ('your-business-uuid-2', 'رضا نوری', '+98935555555', '1928374650'),
-- ('your-business-uuid-3', 'نازنین صادقی', '+98913666666', '5647382910');

-- Sample suppliers (replace business_id values with actual UUIDs)
-- INSERT INTO suppliers (business_id, name, contact_info, credit_wallet_balance) VALUES 
-- ('your-business-uuid-1', 'تامین کالای شرق', '{"phone": "+98912777777", "email": "info@eastsupply.com", "address": "مشهد، بلوار وکیل آباد"}', 15000.00),
-- ('your-business-uuid-1', 'شرکت پخش مرکزی', '{"phone": "+98935888888", "email": "sales@central-dist.ir", "address": "تهران، میدان انقلاب"}', 25000.50),
-- ('your-business-uuid-2', 'تولیدی صنعتی البرز', '{"phone": "+98913999999", "website": "https://alborz-industry.com", "address": "کرج، شهرک صنعتی"}', 8000.75),
-- ('your-business-uuid-3', 'واردات و صادرات جنوب', '{"phone": "+98917000000", "email": "import@south-trade.com", "address": "بوشهر، منطقه آزاد"}', 32000.00);

-- Instructions for using this sample data:
-- 1. First, insert the businesses data above
-- 2. Query the businesses table to get the actual UUIDs: SELECT id, name FROM businesses;
-- 3. Replace the 'your-business-uuid-X' placeholders in the commented sections above with actual UUIDs
-- 4. Uncomment and run the INSERT statements for users, customers, and suppliers

-- Example query to verify data:
-- SELECT 
--     b.name as business_name,
--     COUNT(DISTINCT u.id) as user_count,
--     COUNT(DISTINCT c.id) as customer_count,
--     COUNT(DISTINCT s.id) as supplier_count
-- FROM businesses b
-- LEFT JOIN users u ON b.id = u.business_id
-- LEFT JOIN customers c ON b.id = c.business_id
-- LEFT JOIN suppliers s ON b.id = s.business_id
-- GROUP BY b.id, b.name
-- ORDER BY b.name;