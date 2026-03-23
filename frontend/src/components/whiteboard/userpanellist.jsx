import {useState} from 'react'

const UserListPanel = ({ activeUsers, currentUsername }) => {
    const [isExpanded, setIsExpanded] = useState(true);

    return (
        <div className="bg-white rounded-lg shadow-md border border-gray-200 z-50 w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg">
            {/* Header */}
            <div
                className="flex items-center justify-between p-3 border-b border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors rounded-t-lg"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${activeUsers.length > 0 ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                    <span className="font-semibold text-gray-700 text-sm sm:text-base">
                        Active Users ({activeUsers.length})
                    </span>
                </div>
                <span className={`text-gray-400 text-xs transform transition-transform ${isExpanded ? 'rotate-0' : '-rotate-90'}`}>
                    ▼
                </span>
            </div>

            {/* User List */}
            {isExpanded && (
                <div className="p-2 max-h-[250px] overflow-y-auto">
                    {activeUsers.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-4">Waiting for others...</p>
                    ) : (
                        <ul className="space-y-1">
                            {activeUsers.map((user) => (
                                <li
                                    key={user.id} // Use user.id which should be unique (socket.id)
                                    className="flex items-center gap-3 p-2 rounded hover:bg-gray-100 transition-colors"
                                >
                                    {/* Avatar with Initials */}
                                    <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center text-white font-semibold text-xs flex-shrink-0 shadow-sm">
                                        {user.username.charAt(0).toUpperCase()}
                                    </div>

                                    {/* Username */}
                                    <span className="text-sm text-gray-800 font-medium flex-1 truncate">
                                        {user.username}
                                    </span>

                                    {/* "You" badge */}
                                    {user.username === currentUsername && (
                                        <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">
                                            You
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};

export default UserListPanel;