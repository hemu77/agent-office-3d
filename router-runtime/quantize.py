"""Offline CPU conversion of the verified SkillRet model. No remote model code."""
from pathlib import Path
import sys,hashlib
work=Path(__file__).resolve().parents[1]/'work'
sys.path.insert(0,str(work/'benchlibs'))
from onnxruntime.quantization import quantize_dynamic,QuantType
src=work/'edge109'/'model.onnx'
if hashlib.sha256(src.read_bytes()).hexdigest()!='ccda6702dd056d51943eda6f90a2098c2e176cca77d001eb974c796fd080cf24':
    raise ValueError('Model digest mismatch')
dest=src.with_name('int8.onnx')
quantize_dynamic(str(src),str(dest),weight_type=QuantType.QInt8,per_channel=True,op_types_to_quantize=['MatMul'])
