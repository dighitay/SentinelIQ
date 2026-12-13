"""
Wrapper script calling refresh_exports.py for Power BI star-schema CSV generation.
"""
from refresh_exports import refresh_all_exports

if __name__ == "__main__":
    refresh_all_exports()
