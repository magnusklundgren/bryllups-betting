import dotenv from 'dotenv';

// Before importing the app, which reads DB_DIR when it loads
dotenv.config();

import { app } from './app';

const port = process.env.PORT || 3000;

if (!process.env.ADMIN_PIN) {
  console.warn('ADMIN_PIN is not set, so the host controls are turned off.');
}

app.listen(port, () => {
  console.log(`Backend server running on port ${port}`);
});
