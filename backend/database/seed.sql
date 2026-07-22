-- =============================================================
--  Seed data — product catalog (read-only in v1)
--  Idempotent: safe to re-run (clears products first).
-- =============================================================

USE amazon_auth;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE products;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO products (title, description, brand, category, image, price, stock, rating) VALUES
('Echo Dot (5th Gen) Smart Speaker', 'Smart speaker with Alexa. Bigger vibrant sound, ready to help.', 'Amazon', 'Electronics', 'https://images.unsplash.com/photo-1543512214-318c7553f230?w=400', 49.99, 120, 4.6),
('Wireless Noise Cancelling Headphones', 'Over-ear Bluetooth headphones with 30-hour battery life.', 'SoundCore', 'Electronics', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', 89.90, 65, 4.4),
('Stainless Steel Water Bottle 1L', 'Vacuum insulated, keeps drinks cold 24h / hot 12h.', 'HydroFlow', 'Home & Kitchen', 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400', 24.50, 200, 4.7),
('Mechanical Gaming Keyboard RGB', 'Hot-swappable switches, per-key RGB, aluminium frame.', 'KeyForge', 'Electronics', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400', 74.99, 40, 4.5),
('Cotton Crew Neck T-Shirt', '100% combed cotton, pre-shrunk, available in multiple colors.', 'BasicWear', 'Fashion', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400', 14.99, 300, 4.2),
('Non-Stick Frying Pan 28cm', 'Ceramic non-stick coating, induction compatible.', 'ChefMate', 'Home & Kitchen', 'https://images.unsplash.com/photo-1584990347449-a2d4c2c3f4a3?w=400', 32.00, 85, 4.3),
('Fitness Smartwatch', 'Heart-rate, SpO2, sleep tracking, 7-day battery.', 'PulseFit', 'Electronics', 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400', 59.99, 75, 4.1),
('Hardcover Notebook A5', 'Dotted pages, 160gsm paper, elastic closure.', 'PaperCo', 'Office', 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=400', 12.75, 250, 4.8),
('LED Desk Lamp with USB Port', 'Adjustable brightness, touch control, built-in charging.', 'BrightLite', 'Home & Kitchen', 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400', 27.30, 110, 4.4),
('Running Shoes Lightweight', 'Breathable mesh, cushioned sole, unisex sizes.', 'StrideX', 'Fashion', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400', 64.95, 90, 4.5),
('Portable Bluetooth Speaker', 'Waterproof IPX7, 12-hour playtime, deep bass.', 'BoomBox', 'Electronics', 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400', 39.99, 130, 4.3),
('Ceramic Coffee Mug Set (4)', 'Set of 4 stoneware mugs, 350ml, dishwasher safe.', 'MorningBrew', 'Home & Kitchen', 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400', 22.40, 160, 4.6);
