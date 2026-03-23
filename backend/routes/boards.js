import express from "express";
import { verifyToken } from "../middleware/verifyToken.js";
import {createBoard , getMyBoards, addContributor , checkAccess} from "../controller/board.controller.js";

const router = express.Router();

router.post('/create', verifyToken, createBoard);

router.get('/my-boards', verifyToken, getMyBoards);

router.post('/add-contributor', verifyToken, addContributor);

router.get('/check-access/:roomId', verifyToken, checkAccess);

export default router;