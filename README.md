# BigQuery Release Notes Share Hub

A Flask-based web application to fetch official Google BigQuery release notes and selectively format and share them on X (formerly Twitter).

## Features
- **Smart Parsing**: Decomposes daily update bundles into individual Feature, Issue, or Announcement cards.
- **X/Twitter Integration**: Allows selecting any update card, drafting a tweet with Outfit styles (Professional vs. Enthusiastic), tracking character count, and posting directly via X Web Intent.
- **Responsive Theme**: A modern dashboard with Outfit fonts, CSS gradients, HSL variables, and micro-animations.

## Getting Started
1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Start the application:
   ```bash
   python app.py
   ```
3. Open `http://127.0.0.1:5000` in your web browser.
