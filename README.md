# Secret Santa Email Automation

A Node.js script that automatically generates Secret Santa assignments and sends them via Gmail, with built-in logic to prevent couples from being assigned to each other.

## Features

- Randomly assigns Secret Santa pairings
- Ensures no one gets themselves
- Prevents couples/partners from being assigned to each other
- Sends personalized emails via Gmail API
- Dry run mode to preview assignments before sending
- Automatic retry logic for valid assignment generation

## Prerequisites

- Node.js installed on your system
- A Google Cloud account with Gmail API enabled
- Gmail credentials configured

## Setup

### 1. Install Dependencies

```bash
npm install
```

This will install:
- `googleapis` - Google APIs client library
- `@google-cloud/local-auth` - Local authentication for Google APIs

### 2. Configure Google Cloud & Gmail API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing one)
3. Enable the Gmail API for your project
4. Create OAuth 2.0 credentials:
   - Go to "Credentials" → "Create Credentials" → "OAuth client ID"
   - Choose "Desktop app" as application type
   - Download the credentials file
5. Save the downloaded file as `credentials.json` in this directory

### 3. Update Configuration

Edit [secret-santa.js](secret-santa.js) and update the following:

```javascript
const participants = [
  { name: "Name1", email: "email1@example.com", partner: "Name2" },
  { name: "Name2", email: "email2@example.com", partner: "Name1" },
  // Add more participants...
];

const senderEmail = "your-email@gmail.com";
```

**Configuration notes:**
- `name`: Participant's name (used in emails)
- `email`: Where to send their Secret Santa assignment
- `partner`: Name of their partner (optional - leave blank or omit if no partner)
- If someone doesn't have a partner, set `partner: null` or omit the field entirely

## Usage

### Dry Run (Recommended First)

Test the script without sending emails:

```bash
node secret-santa.js --dry-run
```

This will:
- Generate assignments
- Display all pairings
- Show a preview of the email content
- **NOT** send any actual emails

### Send Emails

Once you're satisfied with the dry run:

```bash
node secret-santa.js
```

On first run, this will:
1. Open a browser for Google OAuth authentication
2. Ask you to authorize the app to send emails on your behalf
3. Save authentication token to `token.json` for future use
4. Generate assignments and send emails

Subsequent runs will use the saved token.

## File Structure

- `secret-santa.js` - Main script
- `credentials.json` - Google OAuth credentials (from Google Cloud Console)
- `token.json` - Saved authentication token (generated on first run)
- `package.json` - Node.js dependencies
- `node_modules/` - Installed packages

## How It Works

1. **Assignment Algorithm**: Randomly shuffles participants and assigns Secret Santa partners, validating that:
   - No one gets themselves
   - Couples don't get each other
   - Retries up to 1000 times if constraints aren't met

2. **Email Sending**: Uses Gmail API to send personalized emails to each participant with their assignment

3. **Authentication**: Uses OAuth 2.0 for secure Gmail access

## Security Notes

- `credentials.json` and `token.json` contain sensitive information
- **Do not commit these files to version control**
- Add them to `.gitignore` if sharing this code
- The script only requests permission to send emails (not read)

## Troubleshooting

**"Could not generate valid Secret Santa assignments"**
- Check that your couples configuration allows for valid assignments
- With couples constraints, you need at least 4 people (2 couples)

**Authentication errors**
- Delete `token.json` and re-run to re-authenticate
- Ensure Gmail API is enabled in Google Cloud Console
- Verify `credentials.json` is valid

**Emails not sending**
- Check that sender email matches your authenticated Google account
- Verify recipient email addresses are correct
- Check Gmail sent folder for confirmation

## Tips

- Always run with `--dry-run` first to verify assignments
- Keep your `credentials.json` and `token.json` secure
- The sender will have all assignments in their Gmail sent folder (avoid peeking!)
- Run this well before your Secret Santa deadline to allow time for troubleshooting

## License

ISC
