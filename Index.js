const { default: makeWASocket, useSingleFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const P = require('pino');
const fs = require('fs');

const { state, saveState } = useSingleFileAuthState('./auth_info.json');

async function startBot() {
  const { version, isLatest } = await fetchLatestBaileysVersion();
  console.log(`Using Baileys version: version.join('.'), isLatest:{isLatest}`);

  const sock = makeWASocket({
    version,
    logger: P({ level: 'silent' }),
    auth: state,
  });

  sock.ev.on('creds.update', saveState);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if(connection === 'close') {
      const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Connection closed, reconnecting:', shouldReconnect);
      if(shouldReconnect) {
        startBot();
      }
    } else if(connection === 'open') {
      console.log('Connected to WhatsApp!');
    }
  });

  sock.ev.on('messages.upsert', async (m) => {console.log('Received message:', JSON.stringify(m, null, 2));

    if (m.type !== 'notify') return;
    const msg = m.messages[0];
    if (!msg.message) return;
    if (msg.key.fromMe) return;

    const messageContent = msg.message.conversation || msg.message.extendedTextMessage?.text;
    const sender = msg.key.remoteJid;

    if(messageContent === '!ping') {
      await sock.sendMessage(sender, { text: 'Pong!' });
    }
  });
}

startBot();
```
