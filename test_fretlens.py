import unittest
from fretlens import solve, TUNING

class FingeringTests(unittest.TestCase):
    def test_same_pitch_two_positions(self):
        for hand in (3,8):
            row=solve([[1,67,.9,2]],[[1,hand,.9]])[0]
            self.assertIn(hand,row['frets'])
            self.assertIsNone(solve([[1,67,.9,2]],[[2,hand,.9]])[0]['hand'])

    def test_chord(self):
        chord=[55,60,65,69]
        row=solve([[1,p,.9,2] for p in chord],[[1,10,.9]])[0]
        self.assertEqual(row['frets'],[-1,10,10,10,10,-1])
        self.assertEqual([b+f for b,f in zip(TUNING,row['frets']) if f>=0],chord)
