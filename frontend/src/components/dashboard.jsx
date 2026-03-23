import { useNavigate, Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { toast } from 'react-toastify'; 

const API_URL = 'http://localhost:3000/api';

function Dashboard() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null); 
    const [myBoards, setMyBoards] = useState([]);
    const [joinRoomId, setJoinRoomId] = useState('');
    const [loading, setLoading] = useState(true);

    // 1. Check Auth & Load Boards
    useEffect(() => {
        const checkAuthAndLoad = async () => {
            try {
                const authRes = await fetch(`${API_URL}/auth/check-auth`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include' 
                });
                
                const authData = await authRes.json();
                
                if (authData.success) {
                    // SUCCESS: User is logged in
                    setUser(authData.user);
                    await fetchMyBoards(); 
                } else {
                    // FAIL: Not logged in
                    toast.info("Please log in first.");
                    setUser(null);
                }
            } catch (err) {
                console.error("Auth check failed", err);
                toast.error("Server Connection Failed. Please try again later.");
            } finally {
                setLoading(false);
            }
        };

        checkAuthAndLoad();
    }, []);

    // 2. Fetch User's Boards
    const fetchMyBoards = async () => {
        try {
            const res = await fetch(`${API_URL}/board/my-boards`, {
                method: 'GET',
                credentials: 'include'
            });
            const data = await res.json();
            if (data.success) {
                setMyBoards(data.boards);
            } else {
                toast.error(data.message || "Failed to load your boards.");
            }
        } catch (err) {
            console.error("Failed to fetch boards", err);
            toast.error("Network error: Could not fetch boards.");
        }
    };

    // 3. Create Room (STRICTLY GATED)
    const createNewRoom = async () => {
        // HANDLES THE REQUEST: If guest, show error immediately
        if (!user) {
            return toast.error("Access Denied: You must Login to create a board.");
        }

        try {
            const res = await fetch(`${API_URL}/board/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include'
            });
            const data = await res.json();

            if (data.success) {
                toast.success("Board created successfully!");
                navigate(`/room/${data.board.roomId}`, { state: { username: user.name } });
            } else {
                toast.error(data.message || "Failed to create board");
            }
        } catch (err) {
            console.error("Creation failed", err);
            toast.error("Server error: Could not create board.");
        }
    };

    // 4. Join Room (STRICTLY GATED)
    const joinRoom = async (targetId = joinRoomId) => {
        if (!targetId.trim()) return toast.warn('Please enter a Room ID.');

        // HANDLES THE REQUEST: If guest, show error immediately
        if (!user) {
            return toast.error("Access Denied: You must Login to join a board.");
        }
        
        try {
            const res = await fetch(`${API_URL}/board/check-access/${targetId}`, {
                method: 'GET',
                credentials: 'include'
            });
            const data = await res.json();

            if (data.allowed) {
                toast.success("Joining room...");
                navigate(`/room/${targetId}`, { state: { username: user.name } });
            } else {
                toast.error(data.message || "Access Denied: You cannot join this private board.");
            }
        } catch (err) {
            console.error("Join check failed", err);
            toast.error("Network Error: Could not verify room access.");
        }
    };

    // Logout Handler
    const handleLogout = async () => {
        // Clear state and redirect
        const res = await fetch(`${API_URL}/auth/logout` , {
            method:'POST',
            credentials:'include'
        })
        const data = await res.json()
        if(data.success) {
          toast.info("Logged out successfully");
          navigate('/');
        }
        setUser(null);
        setMyBoards([]);
    };

    if (loading) return <div className="min-h-screen flex items-center justify-center text-indigo-600 font-bold">Checking Authentication...</div>;

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Navbar */}
            <nav className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold">W</div>
                    <h1 className="text-xl font-bold text-gray-800">Whiteboard Master</h1>
                </div>
                
                {user ? (
                    <div className="flex items-center gap-4">
                        <span className="text-gray-600 hidden sm:block">Hello, <b>{user.name}</b></span>
                        <button 
                            onClick={handleLogout} 
                            className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg text-sm font-medium transition"
                        >
                            Logout
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-4">
                        <Link 
                            to="/login"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-6 rounded-lg transition shadow-sm"
                        >
                            Login
                        </Link>
                    </div>
                )}
            </nav>

            <div className="max-w-7xl mx-auto p-6 md:p-10 space-y-10">
                
                {/* TOP SECTION: Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    
                    {/* Create New Card - UPDATED: Button always visible */}
                    <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-8 text-white shadow-lg flex flex-col justify-between h-64 relative overflow-hidden">
                        <div className="relative z-10">
                            <h2 className="text-3xl font-bold mb-2">Start Fresh</h2>
                            <p className="text-indigo-100">Create a new collaborative canvas.</p>
                        </div>
                        
                        {/* Always show button. Handler checks auth. */}
                        <div className="relative z-10">
                            <button 
                                onClick={createNewRoom}
                                className="bg-white text-indigo-600 font-bold py-3 px-6 rounded-lg hover:bg-gray-100 transition shadow-md w-max"
                            >
                                + Create New Board
                            </button>
                        </div>
                    </div>

                    {/* Join Existing Card */}
                    <div className="bg-white rounded-2xl p-8 shadow-md border border-gray-100 flex flex-col justify-center h-64">
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">Join a Room</h2>
                        <p className="text-gray-500 mb-6">Enter a Room ID to collaborate.</p>
                        
                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder="e.g. 123e4567-e89b..."
                                value={joinRoomId}
                                onChange={(e) => setJoinRoomId(e.target.value)}
                                disabled={!user} 
                                className={`flex-1 px-4 py-3 border border-gray-300 rounded-lg outline-none ${!user ? 'bg-gray-100 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 bg-gray-50'}`}
                            />
                            <button
                                onClick={() => joinRoom()}
                                className={`font-semibold px-6 rounded-lg transition ${!user ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-gray-800 hover:bg-black text-white'}`}
                            >
                                Join
                            </button>
                        </div>
                        {!user && <p className="text-xs text-red-500 mt-2">* You must login to join rooms</p>}
                    </div>
                </div>

                {/* BOTTOM SECTION: My Boards Grid */}
                {user ? (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-gray-800">Your Boards</h2>
                            <button onClick={fetchMyBoards} className="text-indigo-600 hover:underline text-sm">Refresh List</button>
                        </div>

                        {myBoards.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-gray-300">
                                <p className="text-gray-500">You haven't created any boards yet.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {myBoards.map((board) => (
                                    <div 
                                        key={board._id} 
                                        onClick={() => joinRoom(board.roomId)}
                                        className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md border border-gray-200 cursor-pointer transition transform hover:-translate-y-1 group"
                                    >
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="bg-blue-100 p-2 rounded-lg group-hover:bg-blue-200 transition">
                                                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"></path></svg>
                                            </div>
                                            <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-1 rounded">
                                                {new Date(board.updatedAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        
                                        <h3 className="font-bold text-lg text-gray-800 mb-1 truncate">{board.title || "Untitled Board"}</h3>
                                        <p className="text-xs text-gray-500 truncate mb-4">ID: {board.roomId}</p>
                                        
                                        <div className="w-full bg-indigo-50 text-indigo-700 py-2 rounded-lg text-center text-sm font-medium group-hover:bg-indigo-600 group-hover:text-white transition">
                                            Open Board
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    // Fallback for not logged in user
                    <div className="text-center py-20">
                         <h3 className="text-xl text-gray-400 font-medium">Login to view your saved boards</h3>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Dashboard;