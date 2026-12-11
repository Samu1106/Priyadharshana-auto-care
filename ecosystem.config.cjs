module.exports = {
  apps: [
    // ─────────────────────────────────────────────
    // Backend — Express / Node.js API server
    // ─────────────────────────────────────────────
    {
      name: 'autocare-backend',
      cwd: './server',
      script: 'src/server.js',
      interpreter: 'node',
      interpreter_args: '--experimental-vm-modules',
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      merge_logs: true,
      restart_delay: 3000,
      max_restarts: 10,
    },

    // ─────────────────────────────────────────────
    // Frontend — Vite preview (serves production build)
    // ─────────────────────────────────────────────
    {
      name: 'autocare-frontend',
      cwd: './client',
      script: 'node_modules/vite/bin/vite.js',
      args: 'preview --port 5173 --host',
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/frontend-error.log',
      out_file: './logs/frontend-out.log',
      merge_logs: true,
      restart_delay: 3000,
      max_restarts: 10,
    },
  ],
}
