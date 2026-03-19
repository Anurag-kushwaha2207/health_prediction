import openpyxl
import sys

try:
    wb = openpyxl.load_workbook(r'C:\Users\Anurag kushwaha\Downloads\FINAL_DATABASE_MEDIBELL.xlsx', read_only=True)
    ws = wb.active
    
    print(f"Sheet: {ws.title}")
    print(f"Total Rows: {ws.max_row}")
    print(f"Total Columns: {ws.max_column}")
    print()
    
    # Get all rows as list
    rows = list(ws.iter_rows(values_only=True))
    
    if len(rows) == 0:
        print("NO DATA FOUND!")
        sys.exit()
    
    headers = rows[0]
    print("=== ALL COLUMN HEADERS ===")
    for i, h in enumerate(headers):
        print(f"  Col {i+1}: {h}")
    
    print()
    print("=== FIRST 8 DATA ROWS ===")
    for idx in range(1, min(9, len(rows))):
        row = rows[idx]
        print(f"\n--- Row {idx} ---")
        for i, h in enumerate(headers):
            print(f"  {h}: {row[i]}")
    
    print()
    print("=== LAST 3 ROWS ===")
    for idx in range(max(1, len(rows)-3), len(rows)):
        row = rows[idx]
        print(f"\n--- Row {idx} ---")
        for i, h in enumerate(headers):
            print(f"  {h}: {row[i]}")
    
    # Check for unique values in important columns
    print()
    print("=== DATA STATS ===")
    for col_idx, header in enumerate(headers):
        col_vals = [rows[r][col_idx] for r in range(1, len(rows)) if rows[r][col_idx] is not None]
        unique = set(str(v) for v in col_vals)
        print(f"\n{header}:")
        print(f"  Non-null count: {len(col_vals)}")
        print(f"  Unique values: {len(unique)}")
        if len(unique) <= 20:
            print(f"  Values: {sorted(unique)[:20]}")
        else:
            sample = sorted(unique)[:5]
            print(f"  Sample (first 5): {sample}")
    
    wb.close()

except Exception as e:
    print(f"ERROR: {e}")
    import traceback
    traceback.print_exc()
