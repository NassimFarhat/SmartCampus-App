# Passerelle WhatsApp : seule la route du webhook est publiée sur internet (tunnel Cloudflare gratuit, sans compte).
FROM node:22-alpine
RUN wget -q -O /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 \
 && chmod +x /usr/local/bin/cloudflared
WORKDIR /app
COPY scripts/whatsapp-tunnel.js scripts/
ENV CLOUDFLARED=/usr/local/bin/cloudflared BACKEND_HOST=backend BACKEND_PORT=3001
CMD ["node", "scripts/whatsapp-tunnel.js"]
