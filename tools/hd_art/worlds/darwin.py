# Darwin in the HD view: a Victorian laboratory. Walnut, brass, glass and green plaster; original designs.
# Its pieces are in darwin_<part>.py, its people in darwin_people.py.
import darwin_cog, darwin_desk, darwin_lord, darwin_things, darwin_walls, darwin_yard
from darwin_people import PEOPLE

MODELS, FAR = {}, {}
for M in (darwin_desk, darwin_lord, darwin_cog, darwin_walls, darwin_things, darwin_yard):
    MODELS.update(M.MODELS); FAR.update(getattr(M, 'FAR', {}))
MODELS.update(PEOPLE)
