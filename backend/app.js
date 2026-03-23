import express from "express";
import { Server } from "socket.io";
import { createServer } from "http";
import cors from "cors";
import { storeBoard } from './modules/storeBoard.js'
import mongoose from 'mongoose';
import boardRoutes from './routes/boards.js'

import cookieParser from "cookie-parser";
import authRoutes from './routes/auth.js'; 
import dotenv from "dotenv";
dotenv.config();

const port = 3000;

await mongoose.connect("mongodb://127.0.0.1:27017/Whiteboard_Master_DB")
    .then(() => console.log("✅ MongoDB Connected (Whiteboard + Auth)"))
    .catch(err => console.log(err));

const app = express();
const server = createServer(app);

const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
    }
});

app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"], // Update this line
    credentials: true
}));

// --- ADD THESE TWO LINES ---
app.use(express.json()); 
app.use(cookieParser());

app.use('/api/auth', authRoutes); // This activates Login/Signup
app.use('/api/board' , boardRoutes)

app.get("/", (req, res) => {
    res.send("Hello World!");
});

const roomStates = {};

io.on("connection", (socket) => {
    console.log("User Connected !!");
    console.log("Id", socket.id);

    socket.on('join-room', async ({ roomId, username }) => {
        // Initialize the room if it's the first user
        if (!roomStates[roomId]) {
            console.log(`Room ${roomId} not active in memory. Checking database...`);
            try {
                // Check Database for saved state
                const savedBoard = await storeBoard.findOne({ roomId: roomId });

                if (savedBoard && savedBoard.canvasData) {
                    const title = savedBoard.title
                    console.log(`Found saved state for room ${roomId}. Loading into memory.`);
                    // Load the saved canvas state into memory
                    roomStates[roomId] = {
                        canvasState: savedBoard.canvasData,
                        users: [],// Initialize users
                        title: title
                    };
                } 
                else {
                    console.log(`No saved state found or canvasData missing for room ${roomId}. Initializing new room.`);
                    // If not in DB or data is invalid, initialize a new, blank room
                    roomStates[roomId] = {
                        canvasState: { objects: [] }, // Start with blank canvas
                        users: [],
                        title: 'Untitled Whiteboard'
                    };
                    // Optional: Create an entry in the DB immediately for the new room
                    // await storeBoard.create({ roomId: roomId, canvasData: { objects: [] } });
                }
            } catch (error) {
                console.error("Database error loading state on join-room:", error);
                // Fallback: Initialize a blank room in memory to prevent crashes
                roomStates[roomId] = { canvasState: { objects: [] }, users: {} };
            }
        }

        socket.join(roomId);
        console.log(`${username} with ID ${socket.id} joined room ${roomId}`);

        // Store roomId on the socket for easy lookup on disconnect
        socket.roomId = roomId;

        // Add the new user to the array
        roomStates[roomId].users.push({ id: socket.id, username: username });
        console.log(roomStates[roomId].users.length)
        // Broadcast the updated user list to EVERYONE in the room
        io.to(roomId).emit('user-list-update', roomStates[roomId].users);

        // Send the canvas state only to the new user
        socket.emit('canvas-state', roomStates[roomId].canvasState);

        const initialState = {
            title: roomStates[roomId].title,
            canvasState: roomStates[roomId].canvasState
        };
        socket.emit('initial-state', initialState);
    });

    socket.on('cursor-move', ({ roomId, x, y, name }) => {
        // Broadcast to everyone EXCEPT the sender
        socket.broadcast.to(roomId).emit('cursor-move', {
            userId: socket.id,
            name: name,
            x: x,
            y: y
        });
    });

    socket.on('update-title', ({ roomId, newTitle }) => {
        if (roomStates[roomId]) {
            roomStates[roomId].title = newTitle;
            
            io.to(roomId).emit('title-updated', { title: newTitle });
            console.log(`Room ${roomId} title updated: "${newTitle}"`);
            
            roomStates[roomId].hasUnsavedChanges = true
        }
    });

    socket.on('canvas-update', ({ roomId, update }) => {
        if (!roomStates[roomId]) return;
        const currentState = roomStates[roomId].canvasState;

        if (update.action === 'add') {
            currentState.objects.push(update.object);
        } 
        else if (update.action === "modify") {
            const index = currentState.objects.findIndex((ele) => ele.id === update.object.id);
            if (index !== -1) {
                currentState.objects[index] = update.object;
            }
        } 
        else if (update.action === "remove") {
            currentState.objects = currentState.objects.filter((ele) => ele.id !== update.object.id);
        } else if (update.action === "clear") {
            currentState.objects = [];
        }

        roomStates[roomId].hasUnsavedChanges = true
        socket.broadcast.to(roomId).emit('canvas-update', update);
    });

    socket.on('disconnect', async () => {
        console.log('User disconnected:', socket.id);

        const roomId = socket.roomId;

        if (roomId && roomStates[roomId]) {
            let userWhoLeft = null; // Variable to store the user object

            // --- Step 1: Find the user who left AND create the new list ---
            const updatedUsers = roomStates[roomId].users.filter(user => {
                if (user.id === socket.id) {
                    userWhoLeft = user; // Found them! Store their details
                    return false; // Exclude them from the new array
                }
                return true; // Keep everyone else
            });

            // --- Step 2: Save the updated user list back to the state ---
            roomStates[roomId].users = updatedUsers;

            // --- Step 3: Broadcast the specific 'user-left' event ---
            if (userWhoLeft) {
                // Send to everyone *else* in the room
                socket.broadcast.to(roomId).emit('user-left', {
                    id: userWhoLeft.id,
                    username: userWhoLeft.username
                });
                console.log(`User ${userWhoLeft.username} (${userWhoLeft.id}) left room ${roomId}`);
            }
            // Broadcast the new, smaller user list to all remaining users
            io.to(roomId).emit('user-list-update', updatedUsers);

            if (updatedUsers.length === 0) {
                console.log(`Room ${roomId} is now empty. Saving final state to database...`);
                try {
                    // Get the final canvas state from memory
                    const finalCanvasState = roomStates[roomId].canvasState;
                    const title = roomStates[roomId].title;

                    // Save/Update the database entry
                    await storeBoard.updateOne(
                        { roomId: roomId },           // Filter: Find document by roomId
                        {
                            canvasData: finalCanvasState,
                            title: title
                        },                             // Update: Set these fields
                        { upsert: true }              // Options: Create if doesn't exist
                    );
                    console.log(`Saved final state for room ${roomId}.`);

                    delete roomStates[roomId];
                    console.log(`Room ${roomId} removed from active memory.`);

                } catch (error) {
                    console.error("Database error saving state on disconnect:", error);
                    // Decide if you want to keep it in memory on error, or still delete it.
                    // delete roomStates[roomId]; // Optional: Delete even if save failed
                }

                delete roomStates[roomId];
                console.log(`Room ${roomId} is now empty and has been closed.`);
            }
        }
    });
});

// saving into the database !!

const AUTO_SAVE_INTERVAL = 2000;

setInterval(async () => {
    const activeRoomIds = Object.keys(roomStates);

    for (const roomId of activeRoomIds) {
        const room = roomStates[roomId];

        // ONLY SAVE IF CHANGED
        if (room && room.hasUnsavedChanges) {
            try {
                await storeBoard.updateOne(
                    { roomId: roomId },
                    { canvasData: room.canvasState, title: room.title },
                    { upsert: true }
                );
                
                console.log(`[Auto-Save] Saved changes for room: ${roomId}`);
                
                // RESET THE MARKER
                room.hasUnsavedChanges = false; 

            } catch (error) {
                console.error(`[Auto-Save] Failed to save ${roomId}:`, error);
            }
        }
    }
}, AUTO_SAVE_INTERVAL);

server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});