#!/bin/bash

# Database Setup Script for Installment Manager
# This script helps set up the PostgreSQL database for the Installment Manager application

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    print_error "PostgreSQL client (psql) is not installed."
    print_status "Please install PostgreSQL first:"
    print_status "  Ubuntu/Debian: sudo apt-get install postgresql postgresql-client"
    print_status "  CentOS/RHEL: sudo yum install postgresql postgresql-server"
    print_status "  macOS: brew install postgresql"
    exit 1
fi

# Default database name
DEFAULT_DB_NAME="installment_manager"

# Get database name from user
read -p "Enter database name (default: $DEFAULT_DB_NAME): " DB_NAME
DB_NAME=${DB_NAME:-$DEFAULT_DB_NAME}

# Get PostgreSQL user
read -p "Enter PostgreSQL username (default: postgres): " PG_USER
PG_USER=${PG_USER:-postgres}

print_status "Setting up database '$DB_NAME' with user '$PG_USER'..."

# Check if database exists
if sudo -u "$PG_USER" psql -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    print_warning "Database '$DB_NAME' already exists."
    read -p "Do you want to recreate it? This will delete all existing data! (y/N): " RECREATE
    if [[ $RECREATE =~ ^[Yy]$ ]]; then
        print_status "Dropping existing database..."
        sudo -u "$PG_USER" dropdb "$DB_NAME"
    else
        print_status "Using existing database..."
    fi
fi

# Create database if it doesn't exist
if ! sudo -u "$PG_USER" psql -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    print_status "Creating database '$DB_NAME'..."
    sudo -u "$PG_USER" createdb "$DB_NAME"
fi

# Apply schema
print_status "Applying database schema..."
if sudo -u "$PG_USER" psql -d "$DB_NAME" -f "$(dirname "$0")/schema.sql"; then
    print_status "Database schema applied successfully!"
else
    print_error "Failed to apply database schema."
    exit 1
fi

# Show table summary
print_status "Database setup completed. Tables created:"
sudo -u "$PG_USER" psql -d "$DB_NAME" -c "\dt"

print_status "You can now connect to your database with:"
print_status "  psql -d $DB_NAME -U $PG_USER"

print_warning "Remember to:"
print_warning "  1. Configure your application to connect to this database"
print_warning "  2. Create appropriate user accounts and permissions for production use"
print_warning "  3. Set up regular backups"