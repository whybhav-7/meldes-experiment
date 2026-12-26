import 'dotenv/config';
import { createBackendApp } from './app.js';

const PORT = Number(process.env.PORT) || 4000;
const HOST = '0.0.0.0';

const app = createBackendApp();

app.listen(PORT, HOST, () => {
  console.log(`Melde Experiment backend listening on http://${HOST}:${PORT}`);
});
