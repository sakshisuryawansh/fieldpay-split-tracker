# FieldPay & Split Tracker

A simple full-stack web application to record shared expenses and automatically calculate who pays whom.

## Tech Stack
- Frontend: HTML, CSS, JavaScript
- Backend: Python (`http.server`)
- Database: SQLite (`fieldpay.db`)

## Features
- Add shared expenses with payer and comma-separated member splits
- Automatic balance and minimum-transfer settlement calculation
- Persistent storage via REST API (`/api/expenses`) and SQLite
- Responsive layout for desktop and mobile browsers

## How to Run Locally
1. Open a terminal in the project folder.
2. Run `python server.py`
3. Open `http://127.0.0.1:8000` in your browser.
4.
