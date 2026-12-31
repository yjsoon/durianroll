import unittest

from check import audit, route_calls


class BusAudit(unittest.TestCase):
    def test_direction_and_directory(self):
        stops = [dict(BusStopCode=code, Description=name, RoadName='Bay Rd',
                      Longitude=103.856 if code == '00002' else 103.7, Latitude=1.285)
                 for code, name in [('00001', 'West Int'), ('00002', 'Bay'), ('00003', 'East Ter')]]
        routes = [dict(ServiceNo=no, Direction=d, StopSequence=i, BusStopCode=code)
                  for no, d, codes in [('7', 1, ['00001', '00002', '00003']),
                                       ('7', 2, ['00003', '00001']),
                                       ('7A', 1, ['00001', '00002', '00001']),
                                       ('8', 1, ['00002', '00003'])]
                  for i, code in enumerate(codes, 1)]
        self.assertEqual(route_calls(stops, routes[::-1], '7', ['00002'])['calls'], [
            dict(code='00002', direction=1, previous='00001', following='00003', destination='EAST')])
        with self.assertRaises(ValueError):
            route_calls(stops, routes, '7', ['00001'])
        game = dict(stops=[[0, 0, '00002', 'Bay', '7 7A 8', 'Bay Rd']],
                    calls={'00002': [0, 1]}, panels=[['7', 'EAST'], ['7A', 'WEST LOOP']],
                    roads=[['Bay Rd', 4, 1, [], [[10, '00002', '7', 'EAST']]]])
        self.assertEqual(audit(game, stops, routes[::-1])[1], [])
        game['stops'][0][0] = 5
        game['stops'][0][4] = '7 8 9'
        game['panels'][0][1] = 'WEST'
        game['roads'][0][4][0][3] = 'WEST'
        changes = audit(game, stops, routes)[1]
        self.assertEqual({c['field']: c['after'] for c in changes}, {
            'position': [0, 0], 'services': ['7', '7A', '8'],
            'choices': ['EAST'], 'defaultSign': 'EAST',
        })
        game['stops'].clear()
        self.assertEqual(audit(game, stops, routes)[1][0]['field'], 'stop')


if __name__ == '__main__':
    unittest.main()
