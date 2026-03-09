import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bell, Search, LogOut, User, Settings } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { StudentSelector } from "@/components/admin/StudentSelector";
import { NotificationIcon } from "@/components/NotificationIcon";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const DashboardLayout = () => {
  const { user, isAdmin, selectedStudent, logout } = useAuth();
  const navigate = useNavigate();
  const [studentName, setStudentName] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [photoTimestamp, setPhotoTimestamp] = useState(Date.now());

  // Load student name for display
  useEffect(() => {
    const loadStudentName = async () => {
      if (!isAdmin() && user?.id) {
        try {
          const { data, error } = await supabase
            .from('students')
            .select('name, photo_url, profile_photo_url')
            .eq('user_id', user.id)
            .single();

          if (error) throw error;

          if (data?.name) {
            setStudentName(data.name);
            const newPhotoUrl = data.photo_url || data.profile_photo_url || "";
            if (newPhotoUrl !== photoUrl) {
              setPhotoTimestamp(Date.now());
            }
            setPhotoUrl(newPhotoUrl);
          }
        } catch (error) {
          console.error('Error loading student name:', error);
        }
      }
    };

    loadStudentName();

    // Set up real-time subscription for name changes
    if (!isAdmin() && user?.id) {
      const channel = supabase
        .channel('header-student-name')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'students',
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            loadStudentName();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [isAdmin, user?.id]);
  
  const displayName = isAdmin() 
    ? user?.name || "Admin Officer"
    : studentName || user?.name || "Student";
    
  const displayRole = isAdmin() 
    ? "Admin Officer"
    : "Student";
  
  // Get initials for avatar
  const getInitials = (name: string) => {
    if (!name || name === "—" || name === "Student" || name === "Admin Officer") return isAdmin() ? "A" : "S";
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  // Load notifications from localStorage
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    loadNotifications();
    
    // Poll for new notifications every 5 seconds
    const interval = setInterval(loadNotifications, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = () => {
    try {
      if (isAdmin()) {
        // Admin sees leave notifications and certificate notifications
        const leaveNotifications = JSON.parse(localStorage.getItem('leave_notifications') || '[]');
        const certificateNotifications = JSON.parse(localStorage.getItem('certificate_notifications') || '[]');
        
        // Combine and sort by timestamp
        const combined = [...leaveNotifications, ...certificateNotifications]
          .sort((a, b) => b.timestamp - a.timestamp);
        
        setNotifications(combined);
      } else {
        // Students see calendar notifications + their own leave/certificate response notifications
        const calendarNotifications = JSON.parse(localStorage.getItem('calendar_notifications') || '[]');
        const studentLeaveNotifications = JSON.parse(localStorage.getItem(`student_notifications_${user?.id}`) || '[]');
        
        // Combine and sort by timestamp
        const combined = [...calendarNotifications, ...studentLeaveNotifications]
          .sort((a, b) => b.timestamp - a.timestamp);
        
        setNotifications(combined);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const markAsRead = (notificationId: string) => {
    try {
      const updated = notifications.map(n => 
        n.id === notificationId ? { ...n, unread: false } : n
      );
      setNotifications(updated);
      
      // Update the appropriate storage based on notification type
      if (notificationId.startsWith('calendar-')) {
        localStorage.setItem('calendar_notifications', JSON.stringify(updated));
      } else if (notificationId.startsWith('leave-admin-')) {
        // Admin leave notifications
        localStorage.setItem('leave_notifications', JSON.stringify(updated));
      } else if (notificationId.startsWith('cert-admin-')) {
        // Admin certificate notifications
        localStorage.setItem('certificate_notifications', JSON.stringify(updated));
      } else if (notificationId.startsWith('leave-response-') || notificationId.startsWith('cert-ready-')) {
        // Student leave/certificate response notifications
        localStorage.setItem(`student_notifications_${user?.id}`, JSON.stringify(
          updated.filter(n => n.id.startsWith('leave-response-') || n.id.startsWith('cert-ready-'))
        ));
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const unreadCount = notifications.filter(n => n.unread).length;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      
      {/* Main Content */}
      <div className="lg:ml-72 min-h-screen transition-all duration-300">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md border-b border-border px-4 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Search Bar */}
            <div className="hidden md:flex items-center gap-2 bg-muted rounded-xl px-4 py-2.5 w-80">
              <Search className="w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search..."
                className="bg-transparent border-none outline-none text-sm w-full placeholder:text-muted-foreground"
              />
            </div>

            {/* Right Side */}
            <div className="flex items-center gap-4 ml-auto">
              {/* Notifications - New Database-backed System */}
              <NotificationIcon />

              {/* Profile with Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                    <div className="hidden sm:block text-right">
                      <p className="text-sm font-semibold text-foreground">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{displayRole}</p>
                    </div>
                    <Avatar className="w-10 h-10 border-2 border-primary/20" key={`${photoUrl}-${photoTimestamp}`}>
                      <AvatarImage src={photoUrl ? `${photoUrl}?t=${photoTimestamp}` : photoUrl} />
                      <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                        {getInitials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div>
                      <p className="font-semibold">{displayName}</p>
                      <p className="text-xs text-muted-foreground font-normal">{displayRole}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="cursor-pointer">
                    <User className="w-4 h-4 mr-2" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer">
                    <Settings className="w-4 h-4 mr-2" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                    onClick={handleLogout}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    <span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 lg:p-8">
          {/* Admin Student Selector */}
          {isAdmin() && <StudentSelector />}
          
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
