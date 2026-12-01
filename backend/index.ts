import express from "express";
import cors from "cors";
import "dotenv/config";
import userRouter from "./src/routers/user.route";

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globales
app.use(cors());         // Permite peticiones desde el frontend en React
app.use(express.json()); // Parsea el cuerpo de las peticiones JSON (req.body)

// Montaje de rutas
app.use("/users", userRouter);

// Arranque del servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});