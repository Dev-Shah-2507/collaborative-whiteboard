  import { useRef, useEffect, useState } from 'react';
  import io from 'socket.io-client';
  import UserListPanel from './userpanellist';
  import { useParams, useNavigate, useLocation } from 'react-router-dom';
  import Whiteboard from './whiteboard.jsx';
  import { toast } from 'react-toastify';

  const API_URL = 'http://localhost:3000/api';

  function WhiteboardRoom() {
    const { roomId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    
    // Initialize username if available for UI, but don't trust it for Auth
    const [username, setUsername] = useState(location.state?.username || null);
    const [boardTitle, setBoardTitle] = useState('Loading...');
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [titleInputValue, setTitleInputValue] = useState('');
    const [activeUsers, setActiveUsers] = useState([]);
    
    // ALWAYS start loading auth to force a check
    const [isLoadingAuth, setIsLoadingAuth] = useState(true);

    const socketRef = useRef(null);

  // 1. Auth & Access Check (FIXED: Always runs)
    useEffect(() => {
      const verifyUserAndAccess = async () => {
          try {
              // Step 1: Check if User is Logged In (Always ask server)
              const authRes = await fetch(`${API_URL}/auth/check-auth`, {
                  method: 'GET',
                  headers: { 'Content-Type': 'application/json' },
                  credentials: 'include' // This sends the cookie
              });
              const authData = await authRes.json();
              
              if (!authData.success) {
                  // If backend says session is invalid (logged out), block access immediately
                  toast.warn("Session expired. Please login again.");
                  return navigate('/login'); 
              }

              const currentUser = authData.user;

              // Step 2: Check if User has Access to THIS Room
              const accessRes = await fetch(`${API_URL}/board/check-access/${roomId}`, {
                  method: 'GET',
                  headers: { 'Content-Type': 'application/json' },
                  credentials: 'include'
              });
              const accessData = await accessRes.json();

              if (accessData.allowed) {
                  // Success: Set username (confirmed by server) and allow loading
                  setUsername(currentUser.name);
              } else {
                  // Logged in, but not a contributor
                  toast.error(accessData.message || "Access Denied: You are not a contributor.");
                  navigate('/');
              }

          } catch (err) {
              console.error("Room verification failed", err);
              toast.error("Unable to verify access. Returning to dashboard.");
              navigate('/');
          } finally {
              setIsLoadingAuth(false);
          }
      };

      verifyUserAndAccess();
    }, [roomId, navigate]); 

    // 2. Socket Connection
    useEffect(() => {
      // Only connect if Auth is done AND we have a valid username
      if (isLoadingAuth || !username) return;

      socketRef.current = io('http://localhost:3000', {
          withCredentials: true,
          query: { username, roomId }
      });
      
      const socket = socketRef.current;
      
      socket.emit('join-room', { roomId, username });

      socket.on('connect', () => {
        socket.emit('request-initial-state', roomId);
      });

      socket.on('initial-state', (initialState) => {
        if (initialState) {
          setBoardTitle(initialState.title || 'Untitled Whiteboard');
          setTitleInputValue(initialState.title || 'Untitled Whiteboard');
        }
      });

      socket.on('title-updated', ({ title: newTitle }) => {
        setBoardTitle(newTitle); 
        setTitleInputValue(newTitle); 
        setIsEditingTitle(false);
      });

      socket.on('user-list-update', (users) => setActiveUsers(users));
      socket.on('user-left', (userWhoLeft) => { toast.info(`${userWhoLeft.username} left.`); });

      return () => {
        if (socketRef.current) socketRef.current.disconnect();
      };
    }, [roomId, username, isLoadingAuth]);

    // --- Handlers ---
    
    const handleTitleClick = () => { setTitleInputValue(boardTitle); setIsEditingTitle(true); };
    const handleTitleChange = (e) => { setTitleInputValue(e.target.value); };
    
    const handleTitleSave = () => {
      const newTitle = titleInputValue.trim();
      if (newTitle && newTitle !== boardTitle && socketRef.current) {
        socketRef.current.emit('update-title', { roomId, newTitle });
      }
      setIsEditingTitle(false);
    };
    
    const handleTitleKeyDown = (e) => { 
        if (e.key === 'Enter') handleTitleSave(); 
        else if (e.key === 'Escape') setIsEditingTitle(false); 
    };

    // --- Add Contributor ---
    const handleAddContributor = async () => {
        const email = prompt("Enter the email of the user to add:");
        if (!email) return;

        try {
            const res = await fetch(`${API_URL}/board/add-contributor`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ boardId: roomId, email }),
                credentials: 'include'
            });

            const data = await res.json();
            if (data.success) {
                toast.success(`${email} added to board!`);
            } else {
                toast.error(data.message || "Failed to add user");
            }
        } catch (err) {
            console.error(err);
            toast.error("Error connecting to server");
        }
    };

    const handleCopyRoomId = () => {
      navigator.clipboard.writeText(roomId).then(() => toast.success('Room ID copied!')).catch(() => toast.error('Failed'));
    };

    const handleLeaveRoom = () => {
        if(window.confirm("Are you sure you want to leave?")) {
            navigate('/');
        }
    };

    if (isLoadingAuth) {
        return <div className="flex items-center justify-center h-screen text-gray-500 font-bold">Verifying Access...</div>;
    }

    return (
      <div className="flex flex-col h-screen overflow-hidden bg-gray-100">
        <header className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between flex-shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-3 flex-grow min-w-0">
            <button onClick={handleLeaveRoom} className="text-sm text-gray-600 hover:text-gray-900 font-medium flex items-center gap-1">
              ← Leave
            </button>
            <div className="h-5 w-px bg-gray-300"></div>
            
            <div className="flex-grow min-w-0 px-2">
              {isEditingTitle ? (
                <input type="text" value={titleInputValue} onChange={handleTitleChange} onBlur={handleTitleSave} onKeyDown={handleTitleKeyDown} className="text-lg font-semibold border border-indigo-300 rounded px-2 py-0.5 w-full focus:outline-none" autoFocus />
              ) : (
                <h1 className="text-lg font-semibold text-gray-800 truncate cursor-pointer hover:bg-gray-100 px-2 py-0.5 rounded" onClick={handleTitleClick}> {boardTitle} </h1>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
              <button 
                  onClick={handleAddContributor}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-3 py-1.5 rounded transition shadow-sm"
              >
                  + Add User
              </button>

            <UserListPanel activeUsers={activeUsers} currentUsername={username}/>
            <div className="flex items-center gap-2 border-l pl-3 ml-2">
              <span className="text-xs text-gray-500">ID:</span>
              <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono">{roomId.substring(0,8)}...</code>
              <button onClick={handleCopyRoomId} className="text-indigo-600 text-xs hover:underline">Copy</button>
            </div>
          </div>
        </header>

        <main className="flex-grow overflow-hidden">
          {socketRef.current ? (
            <Whiteboard roomId={roomId} username={username} socketRef={socketRef} />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">Connecting to socket...</div>
          )}
        </main>
      </div>
    );
  }

  export default WhiteboardRoom;