import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X, User, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

export const StudentSelector = () => {
  const { selectedStudent, selectStudent } = useAuth();
  const [searchType, setSearchType] = useState<"registerNo" | "name" | "department">("registerNo");
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch students from database when search query changes
  useEffect(() => {
    const fetchStudents = async () => {
      if (searchQuery.length < 2) {
        setStudents([]);
        return;
      }

      setLoading(true);
      try {
        let query = supabase
          .from('students')
          .select('id, register_no, name, email, department, semester, batch, section, current_year');

        // Apply search filter based on search type
        const searchTerm = `%${searchQuery}%`;
        
        if (searchType === 'registerNo') {
          query = query.ilike('register_no', searchTerm);
        } else if (searchType === 'name') {
          query = query.ilike('name', searchTerm);
        } else if (searchType === 'department') {
          query = query.ilike('department', searchTerm);
        }

        const { data, error } = await query.limit(10);

        if (error) throw error;

        setStudents(data || []);
        setShowResults(true);
      } catch (error) {
        console.error('Error fetching students:', error);
        setStudents([]);
      } finally {
        setLoading(false);
      }
    };

    const debounce = setTimeout(() => {
      fetchStudents();
    }, 300);

    return () => clearTimeout(debounce);
  }, [searchQuery, searchType]);

  const handleSelectStudent = (student: any) => {
    selectStudent({
      id: student.id,
      name: student.name,
      registerNo: student.register_no,
      department: student.department,
      year: `Year ${student.current_year}`,
      semester: `Semester ${student.semester}`,
    });
    setShowResults(false);
    setSearchQuery("");
  };

  const handleClearSelection = () => {
    selectStudent(null);
  };

  return (
    <div className="mb-6">
      {selectedStudent ? (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">{selectedStudent.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedStudent.registerNo} • {selectedStudent.department}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearSelection}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4 mr-1" />
                Change
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Select value={searchType} onValueChange={(value: any) => setSearchType(value)}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="registerNo">Register Number</SelectItem>
                    <SelectItem value="name">Student Name</SelectItem>
                    <SelectItem value="department">Department</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={`Search by ${searchType === "registerNo" ? "register number" : searchType}...`}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                    }}
                    onFocus={() => {
                      if (searchQuery.length > 0) {
                        setShowResults(true);
                      }
                    }}
                    onBlur={() => {
                      // Delay hiding to allow click on results
                      setTimeout(() => setShowResults(false), 200);
                    }}
                    className="pl-10"
                  />
                </div>
              </div>

              {showResults && loading && (
                <div className="flex items-center justify-center py-3">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="ml-2 text-sm text-muted-foreground">Searching...</span>
                </div>
              )}

              {showResults && !loading && students.length > 0 && (
                <div className="border border-border rounded-lg max-h-60 overflow-y-auto">
                  {students.map((student) => (
                    <button
                      key={student.id}
                      onClick={() => handleSelectStudent(student)}
                      className="w-full text-left p-3 hover:bg-muted transition-colors border-b border-border last:border-0"
                    >
                      <p className="font-medium text-foreground">{student.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {student.register_no} • {student.department}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {showResults && !loading && searchQuery.length >= 2 && students.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-3">
                  No students found matching "{searchQuery}"
                </p>
              )}
              
              {showResults && !loading && searchQuery.length < 2 && (
                <p className="text-sm text-muted-foreground text-center py-3">
                  Type at least 2 characters to search
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
