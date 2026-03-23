import { storeBoard } from '../modules/storeBoard.js';
import { AuthDB } from '../modules/AuthDB.js';
import { v4 as uuidv4 } from 'uuid';

// --- 1. Create a Board (No title input needed) ---
export const createBoard = async (req, res) => {
    try {
        // We generate a random ID and a default title
        const newBoardId = uuidv4();
        
        const newBoard = new storeBoard({
            roomId: newBoardId,
            title: "Untitled Whiteboard", // Default title
            ownerId: req.userId,          // User ID from the verifyToken middleware
            contributors: []
        });

        await newBoard.save();

        res.status(201).json({ 
            success: true, 
            message: "Board created successfully", 
            board: newBoard 
        });

    } catch (error) {
        console.log("Error creating board:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// --- 2. Get All My Boards (Owned & Shared) ---

// board.controller.js

export const getMyBoards = async (req, res) => {
    try {
        const userId = req.userId;

        const boards = await storeBoard.find({
            $or: [
                { ownerId: userId },
                { contributors: userId }
            ]
        })
        .select('title roomId updatedAt ownerId') // Only get what we need
        .sort({ updatedAt: -1 }); // Newest first

        res.status(200).json({ success: true, boards });
        
    } catch (error) {
        console.log("Error fetching boards:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
// --- 3. Add a Person to the Board (Only Owner can do this) ---
export const addContributor = async (req, res) => {
    try {
        const { boardId, email } = req.body;
        const myId = req.userId;

        // Step A: Find the user we want to add
        const userToAdd = await AuthDB.findOne({ email });
        
        if (!userToAdd) {
            return res.status(404).json({ success: false, message: "User with this email does not exist" });
        }

        // Step B: Find the board AND make sure I am the owner
        // We look for a board that has this ID AND has me as the owner
        const board = await storeBoard.findOne({ roomId: boardId, ownerId: myId });

        if (!board) {
            return res.status(403).json({ 
                success: false, 
                message: "Board not found or you are not the owner" 
            });
        }

        // Step C: Add the user to the list if they aren't already there
        if (board.contributors.includes(userToAdd._id)) {
            return res.status(400).json({ success: false, message: "User is already added" });
        }

        board.contributors.push(userToAdd._id);
        await board.save();

        res.status(200).json({ 
            success: true, 
            message: `${userToAdd.name} added successfully`, 
            board 
        });

    } catch (error) {
        console.log("Error adding contributor:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// --- 4. Check if I am allowed to enter ---
export const checkAccess = async (req, res) => {
    try {
        const { roomId } = req.params;
        const myId = req.userId;

        const board = await storeBoard.findOne({ roomId });

        if (!board) {
            return res.status(404).json({ allowed: false, message: "Board not found" });
        }

        // Check ownership or contribution
        const isOwner = board.ownerId.toString() === myId;
        const isContributor = board.contributors.includes(myId);

        if (isOwner || isContributor) {
            return res.status(200).json({ allowed: true });
        } else {
            return res.status(403).json({ allowed: false, message: "Access denied" });
        }

    } catch (error) {
        console.log("Error checking access:", error);
        res.status(500).json({ allowed: false });
    }
};