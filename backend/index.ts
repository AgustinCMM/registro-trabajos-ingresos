import express from "express";
import cors from "cors";
import "dotenv/config";
import userRouter from "./src/routers/user.route";
import jobRouter from "./src/routers/job.route";
import workdayRouter from "./src/routers/workday.route";
import paymentRouter from "./src/routers/payment.route";
import aiRouter from "./src/routers/ai.route";

const app = express();
const PORT = process.env.PORT || 3000;

// Normaliza la URL del frontend eliminando espacios y barras finales
const frontendUrl = process.env.FRONTEND_URL?.trim().replace(/\/$/, "");

// Orígenes permitidos: local en desarrollo y URL de producción definida en Render
const allowedOrigins = [
  "http://localhost:5173",
  frontendUrl,
].filter(Boolean);

// Middlewares globales
app.use(
  cors({
    origin: (origin, callback) => {
      // Permite herramientas sin cabecera Origin (Postman/curl) o dominios autorizados
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.warn("CORS bloqueado -> origin:", origin, "permitidos:", allowedOrigins);
        callback(null, false);
      }
    },
  })
);
app.use(express.json()); // Parsea el cuerpo de las peticiones JSON (req.body)

// Montaje de rutas
app.use("/users", userRouter);
app.use("/jobs", jobRouter);
app.use("/workdays", workdayRouter);
app.use("/payments", paymentRouter);
app.use("/ai", aiRouter);

// Arranque del servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});