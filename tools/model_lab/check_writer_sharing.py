"""Optional read-only integration check against refit-winds at 43792aac1.

Run separately so the wind imports resolve in their own checkout.
"""
from pathlib import Path
import sys
from unittest.mock import patch

import writer_evidence as shared


def check(checkout):
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(checkout/'tools/model_lab'))
    import wind_writers as writers
    import wind_constants as constants

    def wind_cells(data):
        if 'params' in data:
            return {(model,key):pair for key,param in data['params'].items()
                    for model,pair in zip(data['models'],param['rows'],strict=True)}
        return {(bank,row['name']):row['bands'] for bank,rows in data.items() for row in rows}

    def revisions(path):
        return shared.table_changes(writers.ROOT, writers.TRUNK, path, wind_cells)

    def source_id(sources):
        return shared.source_id(sources, set(writers.TERMS) | {'phil'})

    def block(name,needle,enclosing=False):
        return shared.block(constants.lines,name,needle,enclosing)

    def bands(rows):
        peaks = len(rows)-2

        def unpack(x):
            return {(j,field):v for j,band in enumerate(writers.tonefit.unpack_bands([x]*(5+3*peaks),peaks))
                    for field,v in zip(('type','hz','db','q'),band,strict=True)}

        variable = shared.varying_cells(unpack)
        fixed = unpack(0)
        for j,band in enumerate(rows):
            for field,value in zip(('type','hz','db','q'),band,strict=True):
                if (j,field) not in variable and value != fixed[j,field]:
                    raise ValueError(f'Unexpected fixed band {j} {field}: {value}')
                yield f'band{j}.{field}',value,(j,field) in variable

    with patch.object(writers,'table_changes',revisions), patch.multiple(
            constants, numbers=shared.numbers, unique_bounds=shared.unique_bounds,
            conversion=shared.conversion, block=block, source_id=source_id, band_fields=bands):
        actual = constants.inventory_csv()
    assert actual == (writers.LAB/'wind_constants.csv').read_text()
    print('Shared helpers reproduce all',len(constants.rows),'winds rows')


if __name__ == '__main__':
    check(Path(sys.argv[1]).resolve())
