# Database Schema

This directory contains the PostgreSQL database schema for the Installment Manager application.

## Schema Overview

The schema supports multi-tenancy through a `businesses` table, with the following main entities:

### Tables

1. **businesses** - Multi-tenant business entities
   - Primary key: `id` (UUID)
   - Fields: `name`, `logo_url`, `contact_info` (JSONB)
   - Automatic timestamps: `created_at`, `updated_at`

2. **users** - Application users belonging to businesses
   - Primary key: `id` (UUID)
   - Foreign key: `business_id` → `businesses(id)`
   - Fields: `full_name`, `email` (unique), `hashed_password`, `role`
   - Role enum: `admin`, `staff`
   - Automatic timestamps: `created_at`, `updated_at`

3. **customers** - Customer entities per business
   - Primary key: `id` (UUID)
   - Foreign key: `business_id` → `businesses(id)`
   - Fields: `full_name`, `phone_number`, `national_id`
   - Unique constraint: `(business_id, phone_number)` - phone numbers are unique per business
   - Automatic timestamps: `created_at`, `updated_at`

4. **suppliers** - Supplier entities per business
   - Primary key: `id` (UUID)
   - Foreign key: `business_id` → `businesses(id)`
   - Fields: `name`, `contact_info` (JSONB), `credit_wallet_balance`
   - Automatic timestamps: `created_at`, `updated_at`

### Features

- **Multi-tenancy**: All data is scoped to business entities
- **Automatic timestamps**: `updated_at` fields are automatically updated via triggers
- **Performance indexes**: Strategic indexes on foreign keys and frequently queried fields
- **Data integrity**: Foreign key constraints with CASCADE deletes
- **JSONB support**: Contact information stored as flexible JSON documents

## Usage

### Setup Database

1. Create a PostgreSQL database
2. Execute the schema:

```bash
psql -d your_database_name -f database/schema.sql
```

### Important Notes

- The schema includes DROP commands to reset existing data - use with caution in production
- UUID fields use PostgreSQL's `gen_random_uuid()` function
- All timestamps are stored with timezone information
- The schema grants full permissions to `postgres` and `public` users

### Migration from Current localStorage Structure

The current application uses localStorage with a flat structure. When migrating to PostgreSQL:

1. Extract business information (may need to create default business)
2. Map existing customers/suppliers to the business
3. Consider user authentication requirements
4. Update application code to work with business-scoped data

## File Structure

- `schema.sql` - Complete database schema with all tables, indexes, and triggers