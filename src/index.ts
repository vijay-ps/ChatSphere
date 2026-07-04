import { connDB } from "./config/db"
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import express from "express";
import http from "http";
import dotenv from "dotenv";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import groupRoutes from "./routes/group.routes";
import messageRoutes from "./routes/message.routes";
import { initSocket } from "./sockets/socket";
import { globalLimiter } from "./middleware/rateLimiters";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import { errorHandler } from "./middleware/errorHandler";

dotenv.config();

connDB()

const app = express();

app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "*", // set actual origin in production env vars
    credentials: true,
}));
app.use(express.json({ limit: "10kb" }));
app.use(mongoSanitize());
app.use(errorHandler);
app.use(globalLimiter);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use("/auth", authRoutes);
app.use("/groups", groupRoutes);
app.use("/groups", messageRoutes);

const httpServer = http.createServer(app);
initSocket(httpServer);

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
