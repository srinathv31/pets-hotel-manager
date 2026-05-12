"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { format, parseISO } from "date-fns";
import { MoreHorizontal, Trash2, Eye, Pencil } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { BookingStatusBadge } from "@/components/bookings/booking-status-badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Booking, BookingStatus, Pet, Room } from "@/lib/schemas";

interface BookingRow extends Booking {
  petName: string;
  roomName: string;
}

interface BookingsDataTableProps {
  initialBookings: Booking[];
  pets: Pet[];
  rooms: Room[];
}

const STATUS_OPTIONS: { value: BookingStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked in" },
  { value: "checked_out", label: "Checked out" },
  { value: "cancelled", label: "Cancelled" },
];

export function BookingsDataTable({
  initialBookings,
  pets,
  rooms,
}: BookingsDataTableProps) {
  const petMap = new Map(pets.map((p) => [p.id, p]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "all">(
    "all",
  );
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  // Debounce ref for date changes
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchBookings = useCallback(
    async (params: {
      status: BookingStatus | "all";
      roomId: string;
      from: Date | undefined;
      to: Date | undefined;
    }) => {
      const query = new URLSearchParams();
      if (params.status !== "all") query.set("status", params.status);
      if (params.roomId !== "all") query.set("roomId", params.roomId);
      if (params.from) query.set("from", format(params.from, "yyyy-MM-dd"));
      if (params.to) query.set("to", format(params.to, "yyyy-MM-dd"));

      const res = await fetch(`/api/bookings?${query.toString()}`);
      if (!res.ok) {
        toast.error("Failed to load bookings");
        return;
      }
      const data = (await res.json()) as Booking[];
      startTransition(() => {
        setBookings(data);
      });
    },
    [],
  );

  // Re-fetch when non-date filters change immediately
  useEffect(() => {
    void fetchBookings({
      status: statusFilter,
      roomId: roomFilter,
      from: fromDate,
      to: toDate,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, roomFilter]);

  // Debounce date filter changes (200ms)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchBookings({
        status: statusFilter,
        roomId: roomFilter,
        from: fromDate,
        to: toDate,
      });
    }, 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  function clearDateFilters() {
    setFromDate(undefined);
    setToDate(undefined);
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/bookings/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(err.error ?? "Could not delete booking");
      return;
    }
    toast.success("Booking deleted");
    void fetchBookings({
      status: statusFilter,
      roomId: roomFilter,
      from: fromDate,
      to: toDate,
    });
  }

  const rows: BookingRow[] = bookings.map((b) => ({
    ...b,
    petName: petMap.get(b.petId)?.name ?? b.petId,
    roomName: roomMap.get(b.roomId)?.name ?? b.roomId,
  }));

  const columns: ColumnDef<BookingRow>[] = [
    {
      accessorKey: "petName",
      header: "Pet",
      cell: ({ row }) => (
        <Link
          href={`/pets/${row.original.petId}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          {row.original.petName}
        </Link>
      ),
    },
    {
      accessorKey: "roomName",
      header: "Room",
      cell: ({ row }) => row.original.roomName,
    },
    {
      accessorKey: "checkIn",
      header: "Check-in",
      cell: ({ row }) => format(parseISO(row.original.checkIn), "MMM d, yyyy"),
    },
    {
      accessorKey: "checkOut",
      header: "Check-out",
      cell: ({ row }) => format(parseISO(row.original.checkOut), "MMM d, yyyy"),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <BookingStatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Actions">
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/bookings/${row.original.id}`}>
                <Eye className="size-4" />
                View
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/bookings/${row.original.id}`}>
                <Pencil className="size-4" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => void handleDelete(row.original.id)}
            >
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Status filter */}
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as BookingStatus | "all")}
        >
          <SelectTrigger className="w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Room filter */}
        <Select value={roomFilter} onValueChange={(v) => setRoomFilter(v)}>
          <SelectTrigger className="w-44" aria-label="Filter by room">
            <SelectValue placeholder="All rooms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All rooms</SelectItem>
            {rooms.map((room) => (
              <SelectItem key={room.id} value={room.id}>
                {room.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Date range */}
        <div className="flex items-center gap-2">
          <DatePicker
            value={fromDate}
            onChange={setFromDate}
            placeholder="From"
            className="w-36"
          />
          <DatePicker
            value={toDate}
            onChange={setToDate}
            placeholder="To"
            className="w-36"
          />
          {(fromDate ?? toDate) ? (
            <Button variant="ghost" size="sm" onClick={clearDateFilters}>
              Clear
            </Button>
          ) : null}
        </div>

        {isPending && (
          <span className="text-muted-foreground text-sm">Loading…</span>
        )}
      </div>

      {/* Table */}
      <div className="border-border bg-card ring-foreground/10 rounded-2xl border ring-1">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="text-muted-foreground h-32 text-center"
                >
                  No bookings found. Adjust your filters or create a new
                  booking.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Row count */}
      <p className="text-muted-foreground text-sm">
        {table.getRowModel().rows.length} booking
        {table.getRowModel().rows.length === 1 ? "" : "s"}
      </p>
    </div>
  );
}
