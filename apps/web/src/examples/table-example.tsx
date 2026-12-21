"use client";

import { useState } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { createColumnHelper, rowPaginationFeature, rowSortingFeature, tableFeatures, useTable, type PaginationState, type SortingState } from "@tanstack/react-table";
import { useTanStackTableDevtools } from "@tanstack/react-table-devtools";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Item = { id: string; name: string };
type Params = { pagination: PaginationState; sorting: SortingState; filter: string };
const fixture: Item[] = Array.from({ length: 37 }, (_, i) => ({ id: String(i + 1), name: `Item ${String(i + 1).padStart(2, "0")}` }));
const empty: Item[] = [];
const features = tableFeatures({ rowPaginationFeature, rowSortingFeature });
const helper = createColumnHelper<typeof features, Item>();
const columns = helper.columns([helper.accessor("name", { header: "Nama" })]);
const keys = { all: ["example-items"] as const, list: (params: Params) => [...keys.all, params] as const };

async function listItems({ pagination, sorting, filter }: Params, signal: AbortSignal) {
  signal.throwIfAborted();
  const rows = fixture.filter((item) => item.name.toLowerCase().includes(filter.toLowerCase()));
  if (sorting[0]?.id === "name") rows.sort((a, b) => a.name.localeCompare(b.name) * (sorting[0].desc ? -1 : 1));
  const start = pagination.pageIndex * pagination.pageSize;
  return { rows: rows.slice(start, start + pagination.pageSize), rowCount: rows.length };
}
const itemsQuery = (params: Params) => queryOptions({ queryKey: keys.list(params), queryFn: ({ signal }) => listItems(params, signal) });

export function TableExample() {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [filter, setFilter] = useState("");
  const query = useQuery(itemsQuery({ pagination, sorting, filter }));
  const table = useTable({
    key: "example-items", features, columns, data: query.data?.rows ?? empty,
    getRowId: (row) => row.id, rowCount: query.data?.rowCount ?? 0,
    state: { pagination, sorting }, onPaginationChange: setPagination,
    onSortingChange: (updater) => { setSorting(updater); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    manualPagination: true, manualSorting: true,
  });
  useTanStackTableDevtools(table, { enabled: process.env.NODE_ENV === "development" });
  return <section>
    <label>Cari item <input value={filter} onChange={(event) => { setFilter(event.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} /></label>
    {query.isPending && <p role="status">Memuat…</p>}
    {query.isError && <p role="alert">Gagal memuat. <button type="button" onClick={() => query.refetch()}>Coba lagi</button></p>}
    {query.data && <>
      {query.isFetching && <p role="status">Memperbarui…</p>}
      <Table><caption>Contoh item</caption><TableHeader>{table.getHeaderGroups().map((group) => <TableRow key={group.id}>{group.headers.map((header) => <TableHead key={header.id} scope="col" aria-sort={header.column.getIsSorted() === "asc" ? "ascending" : header.column.getIsSorted() === "desc" ? "descending" : "none"}><button type="button" onClick={header.column.getToggleSortingHandler()}><table.FlexRender header={header} /></button></TableHead>)}</TableRow>)}</TableHeader>
      <TableBody>{table.getRowModel().rows.map((row) => <TableRow key={row.id}>{row.getAllCells().map((cell) => <TableCell key={cell.id}><table.FlexRender cell={cell} /></TableCell>)}</TableRow>)}</TableBody></Table>
      {!query.data.rowCount && <p>{filter ? "Tidak ada hasil pencarian." : "Belum ada data."}</p>}
      <nav aria-label="Halaman item"><button type="button" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>Sebelumnya</button> <span>Halaman {pagination.pageIndex + 1}</span> <button type="button" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Berikutnya</button></nav>
    </>}
  </section>;
}
