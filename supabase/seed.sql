-- RasoiPOS Seed Data (Realistic Indian Restaurant)

-- Staff Profiles
insert into public.profiles (full_name, role, pin) values
  ('Rajesh Sharma (Owner)', 'admin', '1234'),
  ('Vikram Singh (Captain)', 'waiter', '2222'),
  ('Chef Ramesh (Kitchen)', 'kitchen', '3333')
on conflict do nothing;

-- Restaurant Tables T1 - T12
insert into public.restaurant_tables (label, seats, status, sort_order) values
  ('T1', 2, 'available', 1),
  ('T2', 2, 'available', 2),
  ('T3', 4, 'available', 3),
  ('T4', 4, 'available', 4),
  ('T5', 4, 'available', 5),
  ('T6', 4, 'available', 6),
  ('T7', 6, 'available', 7),
  ('T8', 6, 'available', 8),
  ('T9', 4, 'available', 9),
  ('T10', 4, 'available', 10),
  ('T11', 2, 'available', 11),
  ('T12', 8, 'available', 12)
on conflict (label) do nothing;

-- Menu Categories
insert into public.menu_categories (name, sort_order) values
  ('Starters', 1),
  ('Sabzi', 2),
  ('Roti/Breads', 3),
  ('Rice/Dal', 4),
  ('Drinks', 5),
  ('Desserts', 6)
on conflict (name) do nothing;

-- Menu Items
with cats as (
  select id, name from public.menu_categories
)
insert into public.menu_items (category_id, name, price, is_veg, is_available)
select c.id, v.name, v.price, v.is_veg, v.is_available
from (values
  ('Starters', 'Paneer Tikka', 260, true, true),
  ('Starters', 'Hara Bhara Kabab', 210, true, true),
  ('Starters', 'Crispy Corn', 190, true, true),
  ('Starters', 'Chicken Malai Tikka', 310, false, true),
  ('Starters', 'Tandoori Chicken (Half)', 340, false, true),
  ('Sabzi', 'Paneer Butter Masala', 290, true, true),
  ('Sabzi', 'Kadhai Paneer', 280, true, true),
  ('Sabzi', 'Malai Kofta', 300, true, true),
  ('Sabzi', 'Mix Veg Handi', 240, true, true),
  ('Sabzi', 'Butter Chicken', 360, false, true),
  ('Sabzi', 'Chicken Tikka Masala', 350, false, false),
  ('Roti/Breads', 'Tandoori Roti', 25, true, true),
  ('Roti/Breads', 'Butter Roti', 35, true, true),
  ('Roti/Breads', 'Butter Naan', 55, true, true),
  ('Roti/Breads', 'Garlic Naan', 70, true, true),
  ('Roti/Breads', 'Lachha Paratha', 65, true, true),
  ('Rice/Dal', 'Dal Tadka', 210, true, true),
  ('Rice/Dal', 'Dal Makhani', 250, true, true),
  ('Rice/Dal', 'Jeera Rice', 160, true, true),
  ('Rice/Dal', 'Veg Dum Biryani', 270, true, true),
  ('Rice/Dal', 'Chicken Biryani', 320, false, true),
  ('Drinks', 'Masala Chaas', 60, true, true),
  ('Drinks', 'Sweet Lassi', 90, true, true),
  ('Drinks', 'Fresh Lime Soda', 80, true, true),
  ('Drinks', 'Cold Coffee', 120, true, true),
  ('Drinks', 'Masala Chai', 40, true, true),
  ('Desserts', 'Gulab Jamun (2 pcs)', 100, true, true),
  ('Desserts', 'Rasmalai (2 pcs)', 130, true, true),
  ('Desserts', 'Gajar Ka Halwa', 140, true, true),
  ('Desserts', 'Kulfi Falooda', 150, true, true)
) as v(cat_name, name, price, is_veg, is_available)
join cats c on c.name = v.cat_name;

-- Sample Customers
insert into public.customers (name, phone, total_visits, total_spent, last_visit_at) values
  ('Priya Patel', '9876543210', 8, 6420, now() - interval '2 days'),
  ('Amit Verma', '9811223344', 5, 4150, now() - interval '4 days'),
  ('Neha Kapoor', '9900112233', 3, 2890, now() - interval '7 days'),
  ('Rohan Mehta', '9820098200', 12, 11480, now() - interval '1 day')
on conflict (phone) do nothing;
