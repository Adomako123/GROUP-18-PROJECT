import { createApp } from './src/app.js';

const PORT = 3000;
const HOST = '0.0.0.0';

const app = createApp();

app.listen(PORT, HOST, () => {
  console.log(`Campus Clinic server running at http://${HOST}:${PORT}`);
});
