import dotenv from 'dotenv';

// Before importing the app, which reads DB_DIR when it loads
dotenv.config();

import { app } from './app';
import { MIN_PIN_LENGTH } from './middleware/auth';

const port = process.env.PORT || 3000;

if ((process.env.ADMIN_PIN ?? '').length < MIN_PIN_LENGTH) {
  console.warn(`ADMIN_PIN is missing or shorter than ${MIN_PIN_LENGTH} characters, so the host controls are turned off.`);
}

app.listen(port, () => {
  console.log(`Backend server running on port ${port}`);
});
