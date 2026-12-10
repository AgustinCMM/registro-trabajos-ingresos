import express from "express";
import cors from "cors";
import "dotenv/config";
import userRouter from "./src/routers/user.route";

const app = express();
const PORT = process.env.PORT || 3000;

// Orígenes permitidos: local en desarrollo y URL de producción definida en Render
const allowedOrigins = [
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean);

// Middlewares globales
app.use(
  cors({
    origin: (origin, callback) => {
      // Permite herramientas sin cabecera Origin (Postman/curl) o dominios autorizados
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Origen no permitido por CORS"));
      }
    },
  })
);
app.use(express.json()); // Parsea el cuerpo de las peticiones JSON (req.body)

// Montaje de rutas
app.use("/users", userRouter);

// Arranque del servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});