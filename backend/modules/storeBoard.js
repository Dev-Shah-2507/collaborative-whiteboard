import mongoose from "mongoose";

const BoardSchema = new mongoose.Schema({
    // --- Core Fields ---
    roomId: { 
        type: String, 
        required: true, // Every board *must* have a room ID
        unique: true,   // Ensure each room ID is unique in the database
        index: true     // Add an index for faster lookups by roomId
    },
    canvasData: {
        type: mongoose.Schema.Types.Mixed, // Best type for complex, nested Fabric.js JSON
        required: true, 
        default: { objects: [] } // Start with an empty canvas by default
    },
    // --- Useful Metadata ---
    title: {
        type: String,
        trim: true, // Removes leading/trailing whitespace
        default: 'Untitled Whiteboard' // Provide a default name
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AuthDB', // Connects to your Auth Model
        required: true
    },
    
    // List of User IDs who are allowed to view/edit this board
    contributors: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AuthDB'
    }]
    // --- Timestamps (Managed by Mongoose) ---
    // Mongoose will automatically add `createdAt` and `updatedAt` fields
    // and manage them for you.

}, { timestamps: true }); // Enable automatic timestamps

export const storeBoard = mongoose.model('storeBoard', BoardSchema);