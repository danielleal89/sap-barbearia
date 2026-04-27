import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseAdmin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY 
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route para enviar convite por email (cria user in Auth)
  app.post("/api/invite-employee", async (req, res) => {
    try {
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Supabase Admin não configurado. Adicione SUPABASE_SERVICE_ROLE_KEY no .env" });
      }

      const { email, name } = req.body;

      if (!email) {
        return res.status(400).json({ error: "Email é obrigatório" });
      }

      // Convida o usuário; O supabase vai criar o usuário no Auth (se não existir)
      // e vai mandar o email de convite com o link mágico (ou link para setar senha).
      const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: { name }
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      res.json({ success: true, user: data.user });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Catch-all for SPA fallback
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
