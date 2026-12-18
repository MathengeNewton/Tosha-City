#!/usr/bin/env node
/**
 * Local CORS proxy so Expo web (browser) can call the Docker API on :4515.
 * Forwards http://127.0.0.1:4516/* → http://127.0.0.1:4515/*
 */
const http = require('http');

const LISTEN = Number(process.env.PROXY_PORT || 4516);
const TARGET_HOST = process.env.API_HOST || '127.0.0.1';
const TARGET_PORT = Number(process.env.API_PORT || 4515);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, X-Requested-With',
  'Access-Control-Max-Age': '86400',
};

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    res.end();
    return;
  }

  const headers = { ...req.headers, host: `${TARGET_HOST}:${TARGET_PORT}` };
  delete headers['origin'];

  const upstream = http.request(
    {
      hostname: TARGET_HOST,
      port: TARGET_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (up) => {
      const outHeaders = { ...up.headers, ...cors };
      res.writeHead(up.statusCode || 502, outHeaders);
      up.pipe(res);
    },
  );

  upstream.on('error', (err) => {
    res.writeHead(502, { 'Content-Type': 'application/json', ...cors });
    res.end(JSON.stringify({ message: `Proxy could not reach API on ${TARGET_HOST}:${TARGET_PORT}: ${err.message}` }));
  });

  req.pipe(upstream);
});

server.listen(LISTEN, '127.0.0.1', () => {
  console.log(`Owner API proxy: http://127.0.0.1:${LISTEN}/api → http://${TARGET_HOST}:${TARGET_PORT}/api`);
});
