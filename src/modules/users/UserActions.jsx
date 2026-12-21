import { Link } from "react-router-dom";
import {
  UsersRound,
  ChevronDown,
  Stethoscope,
  UserPlus,
  ContactRound,
} from "lucide-react";
import { usePermission } from "@/app/store";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function UserActions() {
  const canRead = usePermission("users.read");
  const canCreate = usePermission("users.create");
  if (!canRead) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          <UsersRound />
          User management
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem asChild>
          <Link to="/administration/users">
            <UsersRound />
            Manage users & roles
          </Link>
        </DropdownMenuItem>
        {canCreate && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/administration/users/new?role=DOCTOR">
                <Stethoscope />
                Add doctor
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/administration/users/new?role=PATIENT">
                <ContactRound />
                Add patient
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/administration/users/new">
                <UserPlus />
                Add staff or other user
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
