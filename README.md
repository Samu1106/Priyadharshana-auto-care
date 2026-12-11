# Priyadharshana Auto Care Management System

A web-based Auto Care Management System designed to support and simplify vehicle service center operations through a centralized management platform.

## Project Overview

The Priyadharshana Auto Care Management System is developed to improve the management of daily activities in an automobile service center. The system is organized into client-side and server-side components to support a structured application architecture.

## Project Structure

```text
Priyadharshana-auto-care/
│
├── client/                 # Frontend application
│
├── server/                 # Backend application
│
├── logs/                   # Application logs
│
├── ecosystem.config.cjs    # PM2 configuration
├── pm2-startup.bat         # PM2 startup script
├── pm2-status.bat          # PM2 status script
├── .gitignore
└── README.md
```

## Technologies Used

- JavaScript
- Node.js
- Vite
- HTML
- CSS
- PM2

*Note: Technologies listed should be verified against the actual project implementation.*

## Key Components

- **Client:** Handles the frontend application and user interface.
- **Server:** Contains backend application functionality.
- **Logs:** Stores application log files.
- **PM2 Configuration:** Supports application process management.

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd Priyadharshana-auto-care
```

### 3. Install Dependencies

Install the dependencies separately inside the client and server directories according to their package.json files.

### 4. Configure Environment Variables

Create the required environment configuration using the provided `.env.example` file.

Do not upload actual passwords, API keys, or sensitive environment variables.

### 5. Run the Application

Follow the client and server startup scripts and configuration provided in their respective directories.

## Project Status

**Development Status:** Ongoing

## Security Notice

- Sensitive credentials and environment variables must not be committed to the repository.
- Keep `.env` files excluded from Git tracking.
- Do not upload unnecessary dependencies or generated build files.

## Author

**Samudi Himansha**

**Dinithi Ukwatta**

**Kavindya Hansamali**

## License

This project is currently maintained as an academic/software development project. No open-source license has been specified.
