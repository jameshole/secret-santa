const fs = require('fs').promises;
const path = require('path');
const process = require('process');
const {authenticate} = require('@google-cloud/local-auth');
const {google} = require('googleapis');

// Gmail API scope
const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];
const TOKEN_PATH = path.join(process.cwd(), 'token.json');
const CREDENTIALS_PATH = path.join(process.cwd(), 'credentials.json');

/**
 * Reads previously authorized credentials from the save file.
 */
async function loadSavedCredentialsIfExist() {
  try {
    const content = await fs.readFile(TOKEN_PATH);
    const credentials = JSON.parse(content);
    return google.auth.fromJSON(credentials);
  } catch (err) {
    return null;
  }
}

/**
 * Serializes credentials to a file compatible with GoogleAuth.fromJSON.
 */
async function saveCredentials(client) {
  const content = await fs.readFile(CREDENTIALS_PATH);
  const keys = JSON.parse(content);
  const key = keys.installed || keys.web;
  const payload = JSON.stringify({
    type: 'authorized_user',
    client_id: key.client_id,
    client_secret: key.client_secret,
    refresh_token: client.credentials.refresh_token,
  });
  await fs.writeFile(TOKEN_PATH, payload);
}

/**
 * Load or request or authorization to call APIs.
 */
async function authorize() {
  let client = await loadSavedCredentialsIfExist();
  if (client) {
    return client;
  }
  client = await authenticate({
    scopes: SCOPES,
    keyfilePath: CREDENTIALS_PATH,
  });
  if (client.credentials) {
    await saveCredentials(client);
  }
  return client;
}

/**
 * Assign Secret Santa partners ensuring no one gets themselves or their partner
 */
function assignSecretSanta(participants) {
  let attempts = 0;
  const maxAttempts = 1000; // Increased for couples constraint

  while (attempts < maxAttempts) {
    const givers = [...participants];
    const receivers = [...participants];
    const assignments = {};
    let success = true;

    // Shuffle receivers array
    for (let i = receivers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
    }

    // Try to assign each giver to a receiver
    for (let i = 0; i < givers.length; i++) {
      const giver = givers[i];
      const receiver = receivers[i];
      
      // Check if giver would get themselves
      if (giver.name === receiver.name) {
        success = false;
        break;
      }
      
      // Check if giver would get their partner
      if (giver.partner && giver.partner === receiver.name) {
        success = false;
        break;
      }
      
      assignments[giver.name] = receiver;
    }

    if (success) {
      return assignments;
    }
    
    attempts++;
  }

  throw new Error('Could not generate valid Secret Santa assignments after 1000 attempts. Check your couples configuration.');
}

/**
 * Create email content
 */
function createEmailContent(recipient, assignment) {
  const subject = '🎁 Your Secret Santa Assignment!';
  
  const body = `Hi ${recipient.name}!

Ho ho ho! 🎅 Your Secret Santa assignment is here!

You are the Secret Santa for: ${assignment.name}

Remember - keep it secret! 🤫

Happy gifting!
Your Secret Santa Organizer`;

  return { subject, body };
}

/**
 * Send email via Gmail API
 */
async function sendEmail(gmail, senderEmail, recipient, assignment) {
  const { subject, body } = createEmailContent(recipient, assignment);
  
  const message = [
    `From: ${senderEmail}`,
    `To: ${recipient.email}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(body).toString('base64')
  ].join('\n');

  const encodedMessage = Buffer.from(message)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  try {
    const result = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });
    return result;
  } catch (error) {
    console.error(`Error sending email to ${recipient.name}:`, error.message);
    return null;
  }
}

/**
 * Main function
 */
async function main() {
  // Check for dry run mode from command line arguments
  const isDryRun = process.argv.includes('--dry-run') || process.argv.includes('-d');
  
  if (isDryRun) {
    console.log("🔍 DRY RUN MODE - No emails will be sent\n");
  }
  
  // CONFIGURATION - UPDATE THESE VALUES
  const participants = [
    { name: "Cliff", email: "holec@tpg.com.au", partner: "Kate" },
    { name: "Kate", email: "khole@tpg.com.au", partner: "Cliff" },
    { name: "Jo", email: " johole89@gmail.com", partner: "Pete" },
    { name: "Pete", email: "peter.vulic@gmail.com", partner: "Jo" },
    { name: "Weej", email: "ohalloran.louise@gmail.com", partner: "Jim" },
    { name: "Jim", email: "jamesc.hole@gmail.com", partner: "Weej" },
  ];

  const senderEmail = "jamesc.hole@gmail.com"; // Update this to your Gmail address

  try {
    // Generate Secret Santa assignments
    console.log("\n🎲 Generating Secret Santa assignments...");
    console.log("   (Ensuring no one gets themselves or their partner)");
    const assignments = assignSecretSanta(participants);

    if (isDryRun) {
      // Dry run mode - just display assignments and email content
      console.log("\n📋 SECRET SANTA ASSIGNMENTS:");
      console.log("=" .repeat(50));
      
      for (const participant of participants) {
        const assignment = assignments[participant.name];
        console.log(`${participant.name} → ${assignment.name}`);
      }
      
      console.log("\n📧 EMAIL PREVIEW:");
      console.log("=" .repeat(50));
      
      // Show one example email
      const firstParticipant = participants[0];
      const firstAssignment = assignments[firstParticipant.name];
      const { subject, body } = createEmailContent(firstParticipant, firstAssignment);
      
      console.log(`\nExample email to ${firstParticipant.name} (${firstParticipant.email}):`);
      console.log(`Subject: ${subject}`);
      console.log(`Body:\n${body}`);
      
      console.log("\n" + "=" .repeat(50));
      console.log("🔍 DRY RUN COMPLETE - No emails were sent");
      
    } else {
      // Real mode - set up Gmail and send emails
      console.log("Setting up Gmail API...");
      const auth = await authorize();
      const gmail = google.gmail({ version: 'v1', auth });
      console.log("✅ Gmail API setup successful!");

      console.log("\n📧 Sending emails...");
      let successfulSends = 0;

      // Send emails to each participant
      for (const participant of participants) {
        const assignment = assignments[participant.name];
        
        const result = await sendEmail(gmail, senderEmail, participant, assignment);
        
        if (result) {
          console.log(`✅ Email sent to ${participant.name}`);
          successfulSends++;
        } else {
          console.log(`❌ Failed to send email to ${participant.name}`);
        }
        
        // Small delay between emails to be polite to the API
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      console.log(`\n🎉 Complete! Successfully sent ${successfulSends} out of ${participants.length} emails.`);
      console.log("\n📝 All assignments are saved in your Gmail sent folder.");
      console.log("🤫 Resist the urge to peek - let the magic happen!");
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    console.log("\nMake sure you have:");
    console.log("1. Downloaded credentials.json from Google Cloud Console");
    console.log("2. Enabled Gmail API in your Google Cloud Project");
    console.log("3. Installed required packages: npm install googleapis @google-cloud/local-auth");
  }
}

// Run the script
if (require.main === module) {
  main();
}